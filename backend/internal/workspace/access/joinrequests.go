/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The organisation's half of "let me in".
 *
 * Somebody with no membership asks (internal/workspace/person), and this is where it is
 * answered. It sits in access rather than beside the asking because that is
 * what it is: a decision about who may act inside this organisation, next to
 * the roles and the memberships it results in.
 *
 * Nothing here is privileged. The queue is this workspace's own rows under the
 * ordinary policy, and accepting writes a membership the same way every other
 * path does. The only thing that reaches outside is the last line — telling the
 * person, whose copy of the request lives in a workspace this session cannot
 * see. That goes through the rail the platform publishes for everybody
 * (nexus.PersonFeed), because a core that declares a capability and never calls
 * it has built the same half-thing pkg/nexus/capability.go was written about.
 */

package access

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"sort"
	"time"

	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/platform/joinform"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// PermissionDecideJoinRequests is what answering the queue takes.
//
// A permission rather than the admin flag because letting a colleague in is
// operational, not structural: it grants the default role and nothing else,
// so it cannot be used to self-elevate the way editing roles can. The default
// grants give every `.manage` permission to managers (00074), which is how a
// manager comes to hold it; 00109 gave it to the organisations that already
// existed.
const PermissionDecideJoinRequests = "join_requests.manage"

// JoinRequest is one person waiting at the door.
type JoinRequest struct {
	ID        string `json:"id"`
	UserID    string `json:"user_id"`
	Name      string `json:"name"`
	Email     string `json:"email"`
	Message   string `json:"message"`
	Status    string `json:"status"`
	CreatedAt string `json:"created_at"`
	// Answers to the organisation's join form (00153), in the form's order
	// and with its labels, so the administrator reads what was asked.
	Answers []JoinAnswer `json:"answers"`
}

// JoinAnswer is one answer as the queue shows it.
type JoinAnswer struct {
	Label string `json:"label"`
	Value string `json:"value"`
}

// labelled puts answers in the form's order under its labels; an answer to a
// field the form no longer has keeps its key as the label rather than vanish.
func labelled(form []joinform.Field, raw []byte) []JoinAnswer {
	answers := map[string]string{}
	_ = json.Unmarshal(raw, &answers)
	out := []JoinAnswer{}
	for _, f := range form {
		if v, ok := answers[f.Key]; ok {
			out = append(out, JoinAnswer{Label: f.Label, Value: v})
			delete(answers, f.Key)
		}
	}
	keys := make([]string, 0, len(answers))
	for k := range answers {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		out = append(out, JoinAnswer{Label: k, Value: answers[k]})
	}
	return out
}

// ErrNoSuchRequest is a request this organisation has not been asked, or has
// already answered. The two are one error on purpose: an administrator poking
// at ids should not learn which of the two it was.
var ErrNoSuchRequest = errors.New("no open request with that id")

// PendingJoinRequests is the queue of the organisation being acted in, oldest
// first.
//
// tenantID is in the WHERE clause and it is not a copy of the policy. The
// policy on join_requests is 00037's wide form: it lets a session read the
// queues of every organisation it has switched on, which is right for a
// person who manages several of them. But the permission that lets somebody
// see this list is checked for one organisation only — the one they are acting
// in (auth.RequirePermission) — and the policy cannot know which of the several
// that was. Without the clause a manager of A who is a plain member of B, with
// both switched on, reads B's queue: names, addresses and messages of people
// B's managers were meant to see.
//
// The names come from registry.join_request_askers (00126), not from
// registry.users. The person asking is almost always from outside, and
// person_isolation (00102) shows a tenant session only people it shares a
// visible membership with: joined to users directly, every outsider's request
// dropped out of the queue without an error. The function returns id, name and
// email of this organisation's pending askers and nobody else; whether this
// caller may see them at all is RequirePermission's question, asked before.
//
// Bounded at MaxPendingListed: the queue is anybody on the deployment who asked,
// so its length is not the organisation's to control. truncated says there are
// more behind the oldest MaxPendingListed; answering those lets the rest in.
func (h *Handlers) PendingJoinRequests(ctx context.Context, tenantID string) (queue []JoinRequest, truncated bool, err error) {
	var formRaw []byte
	if err := h.db.QueryRow(ctx, `SELECT join_fields FROM registry.tenants WHERE id = $1::uuid`, tenantID).Scan(&formRaw); err != nil {
		return nil, false, fmt.Errorf("read the join form: %w", err)
	}
	form := joinform.Parse(formRaw)
	rows, err := h.db.Query(ctx, `
		SELECT j.id::text, j.user_id::text, u.name, u.email, j.message, j.status, j.created_at, j.answers
		  FROM workspace.join_requests j
		  JOIN registry.join_request_askers($1::uuid) u ON u.id = j.user_id
		 WHERE j.tenant_id = $1::uuid AND j.status = 'PENDING'
		 ORDER BY j.created_at, j.id
		 LIMIT $2`, tenantID, MaxPendingListed+1)
	if err != nil {
		return nil, false, fmt.Errorf("list the people asking to join: %w", err)
	}
	defer rows.Close()

	queue = make([]JoinRequest, 0, 8)
	for rows.Next() {
		var one JoinRequest
		var createdAt time.Time
		var answers []byte
		if err := rows.Scan(&one.ID, &one.UserID, &one.Name, &one.Email,
			&one.Message, &one.Status, &createdAt, &answers); err != nil {
			return nil, false, fmt.Errorf("read a request: %w", err)
		}
		one.CreatedAt = createdAt.Format(time.RFC3339)
		one.Answers = labelled(form, answers)
		queue = append(queue, one)
	}
	if err := rows.Err(); err != nil {
		return nil, false, fmt.Errorf("read the requests: %w", err)
	}
	if len(queue) > MaxPendingListed {
		return queue[:MaxPendingListed], true, nil
	}
	return queue, false, nil
}

// MaxPendingListed is how many open requests one read returns.
const MaxPendingListed = 500

// Decide answers one request, and tells the person.
//
// Accepting writes the membership here rather than through a trigger on the
// request, so the quota is checked at the moment it is spent and the failure
// arrives as an error the administrator can read instead of a row that was
// silently not created.
//
// tenantID is the organisation being acted in, for the reason
// PendingJoinRequests gives: the permission was checked there and nowhere else.
// Another organisation's request is ErrNoSuchRequest — the same answer as an id
// that does not exist — rather than the policy's refusal surfacing later as a
// 500 that confirms the id is real.
func (h *Handlers) Decide(ctx context.Context, tenantID, requestID, actorUserID string, accept bool) error {
	// A malformed id is a request nobody has been asked, not a database error:
	// passed through, the cast fails with 22P02 and the administrator gets a 500.
	if _, err := uuid.Parse(requestID); err != nil {
		return ErrNoSuchRequest
	}

	tx, err := h.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var userID string
	// FOR UPDATE, so two administrators pressing accept at the same moment do
	// not both write a membership: the second one finds the row already
	// decided and stops at the status check below.
	err = tx.QueryRow(ctx,
		`SELECT user_id::text FROM workspace.join_requests
		  WHERE id = $1::uuid AND tenant_id = $2::uuid AND status = 'PENDING' FOR UPDATE`,
		requestID, tenantID).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNoSuchRequest
	}
	if err != nil {
		return fmt.Errorf("read the request: %w", err)
	}

	var organisation string
	if err := tx.QueryRow(ctx, `SELECT name FROM registry.tenants WHERE id = $1::uuid`, tenantID).Scan(&organisation); err != nil {
		return fmt.Errorf("read the organisation: %w", err)
	}

	status := nexus.RequestDeclined
	if accept {
		status = nexus.RequestAccepted
		if err := h.authn.CheckUserQuota(ctx, tx, tenantID); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx,
			`INSERT INTO workspace.memberships (tenant_id, user_id)
			 SELECT $1::uuid, $2::uuid
			  WHERE NOT EXISTS (SELECT 1 FROM workspace.memberships
			                     WHERE tenant_id = $1::uuid AND user_id = $2::uuid)`,
			tenantID, userID); err != nil {
			return fmt.Errorf("add them to the organisation: %w", err)
		}
	}

	if _, err := tx.Exec(ctx,
		`UPDATE workspace.join_requests
		    SET status = $2, decided_by = $3::uuid, decided_at = NOW()
		  WHERE id = $1::uuid`, requestID, status, actorUserID); err != nil {
		return fmt.Errorf("record the decision: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}

	// After the commit, not inside it. The person's copy is a projection: if
	// publishing fails the decision still stands, and the next decision on the
	// same request — or a retry — writes it. Inside the transaction a failure
	// here would roll back a membership that was correctly granted.
	// The person hears of it as well (docs/REQUESTS.md): the bell, pointing at
	// their «Илгээсэн». A failure to ring is logged, not returned — the
	// decision and the person's copy stand without it.
	if err := nexus.Notify(ctx, joinDecided(userID, requestID, organisation, accept)); err != nil {
		slog.WarnContext(ctx, "join request: could not tell the person", "request", requestID, "error", err)
	}
	feed, err := nexus.Capability[nexus.PersonFeed]()
	if err != nil {
		return nil
	}
	return feed.PublishTo(ctx, userID, nexus.PersonItem{
		SourceApp:           "io.gerege.nexus.core",
		SourceRef:           requestID,
		ProviderWorkspaceID: tenantID,
		Code:                "join_request",
		Status:              status,
	})
}

// joinDecided is the person's notification of an organisation's answer.
func joinDecided(userID, requestID, organisation string, accept bool) nexus.Notification {
	n := nexus.Notification{
		UserID: userID, App: "io.gerege.nexus.core", Key: "join_request:" + requestID, Kind: "join.decided",
		Link:  "/account/messages?f=requests",
		Title: map[string]string{"mn": organisation + " таны хүсэлтийг татгалзлаа", "en": organisation + " declined your request"},
		Body:  map[string]string{"mn": "Байгууллагад нэгдэх хүсэлт", "en": "Request to join"},
	}
	if accept {
		n.Title = map[string]string{"mn": organisation + " таныг гишүүнээр авлаа", "en": organisation + " accepted you as a member"}
	}
	return n
}
