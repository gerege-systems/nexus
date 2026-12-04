/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Messages between a citizen and an organisation, and among one
 * organisation's staff (migration 00197).
 *
 * Nothing here decides who may read what. Every read runs as the tenant role
 * under conversation_party, and every write is a definer function that checks
 * the session itself; the WHERE clauses below only narrow what is asked for, so
 * the per-row may_read_conversation runs over a handful of rows, not the table.
 */

package messages

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"log/slog"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// Store is the messenger over the pool dbguard binds.
type Store struct {
	db     *pgxpool.Pool
	notify nexus.Notifier
	authn  *auth.Handlers
	// rings bounds how many messages ring at once, so a burst of posts in a large
	// organisation does not take the request pool's connections from requests.
	rings chan struct{}
}

// ringSlots is how many messages may ring at once on one replica.
const ringSlots = 4

// New builds the messenger. authn is for the one permission gate the routes
// need (blocking a citizen).
func New(db *pgxpool.Pool, notify nexus.Notifier, authn *auth.Handlers) *Store {
	return &Store{db: db, notify: notify, authn: authn, rings: make(chan struct{}, ringSlots)}
}

// Member is one person in a staff conversation.
type Member struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Message is one message as the reader sees it.
type Message struct {
	ID string `json:"id"`
	// SenderID is blank for the citizen on a reply made as the organisation:
	// staff_name already says who typed it, and their account is not the citizen's to know.
	SenderID string `json:"sender_id,omitempty"`
	// SenderPeer names the sender for P2P (POST …/signal, PeerOf): set even where SenderID is not.
	SenderPeer string `json:"sender_peer,omitempty"`
	SenderName string `json:"sender_name"`
	// StaffName is who typed a reply made as the organisation; the citizen
	// reads it small under the organisation's name. Empty otherwise.
	StaffName string `json:"staff_name,omitempty"`
	AsTenant  bool   `json:"as_tenant"`
	Body      string `json:"body"`
	// Attachments are files the sender's device holds (attachments.go); empty for most messages.
	Attachments []Attachment `json:"attachments,omitempty"`
	CreatedAt   string       `json:"created_at"`
}

// Conversation is one row of the list.
type Conversation struct {
	ID            string   `json:"id"`
	Kind          string   `json:"kind"`
	Title         string   `json:"title"`
	TenantID      string   `json:"tenant_id"`
	TenantName    string   `json:"tenant_name"`
	CitizenID     string   `json:"citizen_id,omitempty"`
	CitizenName   string   `json:"citizen_name,omitempty"`
	Members       []Member `json:"members,omitempty"`
	LastMessage   *Message `json:"last_message,omitempty"`
	Unread        int      `json:"unread"`
	Blocked       bool     `json:"blocked"`
	LastMessageAt string   `json:"last_message_at"`
	// PartyName and PartyKind are a partner conversation's other side, as this
	// workspace sees it ("organisation" or "personal"); Closed is set once the
	// partnership has ended, when it is read but not written.
	PartyName string `json:"party_name,omitempty"`
	PartyKind string `json:"party_kind,omitempty"`
	// PartyID is that side's workspace: the partner it is (GET /partners' party_id), for an app's cards in it —
	// on an organisation's side of a person's conversation, the person's own when they are partners (00225).
	PartyID string `json:"party_id,omitempty"`
	Closed  bool   `json:"closed,omitempty"`
}

// listLimit bounds the list and the unread count alike.
const listLimit = 200

// present names who a message is from, to me. To the citizen a reply made as
// the organisation is the organisation's: its sender_name is the organisation
// and its sender_id is blank (staff_name says who typed it). The citizen's own
// name comes from conversation_citizen_name, because staff share no membership
// with them and person_isolation hides them in registry.users.
//
// With a partner conversation's sides (partyName set): a message written
// for the other side is that side's (its name, the typist as staff_name when
// it is an organisation, no account id); one written for this workspace is
// the colleague's or mine, by name.
func present(m *Message, userName, me, citizenID, citizenName, tenantName, senderTenant, myTenant, partyName string) {
	if partyName != "" {
		if senderTenant != "" && senderTenant != myTenant {
			m.SenderName, m.SenderID = partyName, ""
			return
		}
		m.SenderName, m.StaffName = userName, ""
		return
	}
	switch {
	case m.AsTenant && me == citizenID:
		m.SenderName, m.SenderID = tenantName, ""
	case citizenID != "" && m.SenderID == citizenID:
		m.SenderName = citizenName
	default:
		m.SenderName = userName
	}
}

func stamp(t time.Time) string { return t.UTC().Format(time.RFC3339Nano) }

// nullable is a uuid argument that may be absent.
func nullable(id string) any {
	if id == "" {
		return nil
	}
	return id
}

// home reports whether the workspace is a citizen's own (or none): there the
// list is the citizen's threads with organisations, not a tenant's.
func (s *Store) home(ctx context.Context, workspaceID string) (bool, error) {
	if workspaceID == "" {
		return true, nil
	}
	var kind string
	err := s.db.QueryRow(ctx, `SELECT kind FROM registry.tenants WHERE id = $1::uuid`, workspaceID).Scan(&kind)
	if errors.Is(err, pgx.ErrNoRows) {
		return true, nil
	}
	return kind == "personal", err
}

// scope is the WHERE that narrows a conversation query to this workspace: a
// citizen's own threads at home, the organisation's conversations otherwise.
// Policies decide which of those the caller sees; the narrowing only spares
// may_read_conversation rows it would refuse anyway. A member who cannot answer
// citizens is narrowed to the staff conversations they are in, so the badge
// poll does not walk every citizen thread, and nobody's own citizen thread is
// listed on the organisation's side: it belongs to their home.
func (s *Store) scope(ctx context.Context, claims auth.UserClaims) (string, []any, error) {
	home, err := s.home(ctx, claims.WorkspaceID)
	if err != nil {
		return "", nil, err
	}
	// Both forms name $1 and $2, so the argument list is the same either way.
	if home {
		return `((c.kind = 'org' AND c.citizen_id = $1::uuid)
		         OR (c.kind = 'partner' AND NULLIF(current_setting('app.current_tenant', true), '')::uuid IN (c.tenant_id, c.peer_tenant_id)))
		        AND $2::uuid IS NULL`, []any{claims.UserID, nil}, nil
	}
	where := `(c.tenant_id = $2::uuid OR c.peer_tenant_id = $2::uuid) AND c.citizen_id IS DISTINCT FROM $1::uuid`
	replies := claims.IsAdmin
	if !replies {
		granted, err := s.authn.Permissions().GetUserPermissions(ctx, claims.WorkspaceID, claims.UserID)
		if err != nil {
			return "", nil, err
		}
		replies = granted[PermissionReply]
	}
	if !replies {
		where += ` AND c.kind = 'staff' AND EXISTS (SELECT 1 FROM registry.conversation_participants mine
		                                             WHERE mine.conversation_id = c.id AND mine.user_id = $1::uuid)`
	}
	return where, []any{claims.UserID, claims.WorkspaceID}, nil
}

// Conversations lists the workspace's conversations, newest first; only, when
// not "", narrows it to one.
func (s *Store) Conversations(ctx context.Context, claims auth.UserClaims, only string) ([]Conversation, error) {
	where, args, err := s.scope(ctx, claims)
	if err != nil {
		return nil, err
	}
	var one any
	if only != "" {
		one = only
	}
	args = append(args, one)
	rows, err := s.db.Query(ctx, `
		SELECT c.id::text, c.kind, c.title, c.tenant_id::text, t.name, coalesce(c.citizen_id::text, ''),
		       CASE WHEN c.kind = 'org' THEN coalesce(registry.conversation_citizen_name(c.id), '') ELSE '' END,
		       c.blocked_at IS NOT NULL, c.last_message_at,
		       (SELECT count(*) FROM (SELECT 1 FROM registry.messages m
		                               WHERE m.conversation_id = c.id AND m.created_at > coalesce(p.last_read_at, 'epoch')
		                                 AND m.sender_id IS DISTINCT FROM $1::uuid LIMIT 100) n),
		       lm.id::text, coalesce(lm.sender_id::text, ''), coalesce(u.name, ''), lm.as_tenant, lm.body, lm.created_at,
		       CASE WHEN lm.as_tenant THEN coalesce(registry.message_staff_name(lm.id), '') ELSE '' END,
		       coalesce(lm.sender_tenant_id::text, ''), coalesce(pp.party_name, ''), coalesce(pp.party_kind, ''),
		       coalesce(pp.party_id::text, CASE WHEN c.kind = 'org' THEN registry.conversation_citizen_home(c.id)::text END, ''),
		       c.kind = 'partner' AND NOT coalesce(pp.open, false)
		  FROM registry.conversations c
		  JOIN registry.tenants t ON t.id = c.tenant_id
		  LEFT JOIN LATERAL registry.conversation_party(c.id) pp ON c.kind = 'partner'
		  LEFT JOIN registry.conversation_participants p ON p.conversation_id = c.id AND p.user_id = $1::uuid
		  LEFT JOIN LATERAL (SELECT * FROM registry.messages m WHERE m.conversation_id = c.id
		                        AND m.created_at > coalesce(p.cleared_at, '-infinity')
		                      ORDER BY m.created_at DESC, m.id DESC LIMIT 1) lm ON true
		  LEFT JOIN registry.users u ON u.id = lm.sender_id
		 WHERE `+where+` AND ($3::uuid IS NULL OR c.id = $3::uuid)
		   -- Deleted by this reader (clear_conversation): off the list until something new comes, or it is opened.
		   -- What waits on an answer (conversation_waits) keeps it there: nothing unfinished is deleted.
		   AND ($3::uuid IS NOT NULL OR NOT coalesce(p.hidden AND c.last_message_at <= p.cleared_at, false)
		        OR registry.conversation_waits(c.id))
		 ORDER BY c.last_message_at DESC, c.id
		 LIMIT `+strconv.Itoa(listLimit), args...)
	if err != nil {
		return nil, fmt.Errorf("list conversations: %w", err)
	}
	defer rows.Close()
	out := make([]Conversation, 0, 16)
	var staffIDs []string
	for rows.Next() {
		var c Conversation
		var last time.Time
		var msgID, body *string
		var asTenant *bool
		var created *time.Time
		var senderID, userName, staff, senderTenant string
		if err := rows.Scan(&c.ID, &c.Kind, &c.Title, &c.TenantID, &c.TenantName, &c.CitizenID, &c.CitizenName,
			&c.Blocked, &last, &c.Unread, &msgID, &senderID, &userName, &asTenant, &body, &created, &staff,
			&senderTenant, &c.PartyName, &c.PartyKind, &c.PartyID, &c.Closed); err != nil {
			return nil, fmt.Errorf("read a conversation: %w", err)
		}
		c.LastMessageAt = stamp(last)
		if msgID != nil {
			m := &Message{ID: *msgID, SenderID: senderID, AsTenant: *asTenant, Body: *body, CreatedAt: stamp(*created), StaffName: staff,
				SenderPeer: PeerOf(c.ID, senderID)}
			present(m, userName, claims.UserID, c.CitizenID, c.CitizenName, c.TenantName, senderTenant, claims.WorkspaceID, c.PartyName)
			c.LastMessage = m
		}
		if c.Kind == "staff" {
			staffIDs = append(staffIDs, c.ID)
		}
		out = append(out, c)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if len(staffIDs) == 0 {
		return out, nil
	}

	// Staff share the organisation's membership, so person_isolation shows
	// them to each other; no definer needed for these names.
	members := map[string][]Member{}
	mrows, err := s.db.Query(ctx, `
		SELECT p.conversation_id::text, p.user_id::text, coalesce(u.name, '')
		  FROM registry.conversation_participants p
		  LEFT JOIN registry.users u ON u.id = p.user_id
		 WHERE p.conversation_id = ANY($1::uuid[])
		 ORDER BY p.joined_at, p.user_id`, staffIDs)
	if err != nil {
		return nil, fmt.Errorf("list members: %w", err)
	}
	defer mrows.Close()
	for mrows.Next() {
		var conv string
		var m Member
		if err := mrows.Scan(&conv, &m.ID, &m.Name); err != nil {
			return nil, fmt.Errorf("read a member: %w", err)
		}
		members[conv] = append(members[conv], m)
	}
	if err := mrows.Err(); err != nil {
		return nil, err
	}
	for i := range out {
		out[i].Members = members[out[i].ID]
	}
	return out, nil
}

// Open opens (or finds) a conversation and reports whether it is new.
func (s *Store) Open(ctx context.Context, kind, slug string, memberIDs []string, title, partnership string) (string, bool, error) {
	var id string
	var created bool
	var err error
	switch kind {
	case "org":
		err = s.db.QueryRow(ctx, `SELECT conversation_id::text, created FROM registry.open_org_conversation($1)`, slug).Scan(&id, &created)
	case "staff":
		err = s.db.QueryRow(ctx, `SELECT conversation_id::text, created FROM registry.open_staff_conversation($1::uuid[], $2)`,
			memberIDs, title).Scan(&id, &created)
	case "partner":
		// A partner organisation and person share their citizen thread; two organisations or two people a partner one.
		err = s.db.QueryRow(ctx, `SELECT conversation_id::text, created FROM registry.open_partner_conversation($1::uuid)`,
			partnership).Scan(&id, &created)
	default:
		return "", false, errBadRequest
	}
	return id, created, err
}

// errBadRequest is a request the handler refuses before asking the database.
var errBadRequest = errors.New("bad request")

type cursor struct {
	at time.Time
	id string
}

func (c cursor) String() string {
	return base64.RawURLEncoding.EncodeToString([]byte(c.at.UTC().Format(time.RFC3339Nano) + "|" + c.id))
}

// parseCursor reads base64url without padding of (created_at RFC3339Nano "|"
// id): URL-safe, so a client puts it in ?after= / ?before= as it is.
func parseCursor(raw string) (*cursor, error) {
	if raw == "" {
		return nil, nil
	}
	b, err := base64.RawURLEncoding.DecodeString(raw)
	if err != nil {
		return nil, errBadRequest
	}
	at, id, ok := strings.Cut(string(b), "|")
	t, err := time.Parse(time.RFC3339Nano, at)
	if !ok || err != nil || id == "" {
		return nil, errBadRequest
	}
	return &cursor{at: t, id: id}, nil
}

// errNotFound is a conversation the caller cannot read, or that is not there.
var errNotFound = errors.New("no such conversation")

// Messages is one page of a conversation, oldest first.
//
// after walks forward (polling for what is new), before walks back (loading
// older); with neither it is the newest page. The cursor is (created_at, id),
// so two messages written in the same instant are both seen. next continues in
// the same direction: after the newest returned, or before the oldest when the
// page was full.
func (s *Store) Messages(ctx context.Context, claims auth.UserClaims, conversation, afterRaw, beforeRaw string, limit int) ([]Message, string, error) {
	after, err := parseCursor(afterRaw)
	if err != nil {
		return nil, "", err
	}
	before, err := parseCursor(beforeRaw)
	if err != nil || (after != nil && before != nil) {
		return nil, "", errBadRequest
	}
	if limit <= 0 || limit > 100 {
		limit = 50
	}

	var citizenID, citizenName, tenantName, partyName string
	err = s.db.QueryRow(ctx, `
		SELECT coalesce(c.citizen_id::text, ''), coalesce(registry.conversation_citizen_name(c.id), ''), t.name,
		       coalesce((SELECT party_name FROM registry.conversation_party(c.id)), '')
		  FROM registry.conversations c JOIN registry.tenants t ON t.id = c.tenant_id
		 WHERE c.id = $1::uuid`, conversation).Scan(&citizenID, &citizenName, &tenantName, &partyName)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, "", errNotFound
	}
	if err != nil {
		return nil, "", err
	}

	const cols = `SELECT m.id::text, coalesce(m.sender_id::text, ''), coalesce(u.name, ''), m.as_tenant, m.body, m.attachments, m.created_at,
		       CASE WHEN m.as_tenant THEN coalesce(registry.message_staff_name(m.id), '') ELSE '' END,
		       coalesce(m.sender_tenant_id::text, '')
		  FROM registry.messages m LEFT JOIN registry.users u ON u.id = m.sender_id
		 WHERE m.conversation_id = $1::uuid
		   -- What this reader deleted (clear_conversation) is gone from their side.
		   AND m.created_at > coalesce((SELECT p.cleared_at FROM registry.conversation_participants p
		                                 WHERE p.conversation_id = m.conversation_id
		                                   AND p.user_id = NULLIF(current_setting('app.current_user', true), '')::uuid), '-infinity') `
	var rows pgx.Rows
	switch {
	case after != nil:
		rows, err = s.db.Query(ctx, cols+`AND (m.created_at, m.id) > ($2, $3::uuid) ORDER BY m.created_at, m.id LIMIT $4`,
			conversation, after.at, after.id, limit)
	case before != nil:
		rows, err = s.db.Query(ctx, cols+`AND (m.created_at, m.id) < ($2, $3::uuid) ORDER BY m.created_at DESC, m.id DESC LIMIT $4`,
			conversation, before.at, before.id, limit)
	default:
		rows, err = s.db.Query(ctx, cols+`ORDER BY m.created_at DESC, m.id DESC LIMIT $2`, conversation, limit)
	}
	if err != nil {
		return nil, "", fmt.Errorf("read messages: %w", err)
	}
	defer rows.Close()
	out := make([]Message, 0, limit)
	var times []time.Time
	for rows.Next() {
		var m Message
		var userName, senderTenant string
		var at time.Time
		if err := rows.Scan(&m.ID, &m.SenderID, &userName, &m.AsTenant, &m.Body, &m.Attachments, &at, &m.StaffName, &senderTenant); err != nil {
			return nil, "", fmt.Errorf("read a message: %w", err)
		}
		m.CreatedAt = stamp(at)
		m.SenderPeer = PeerOf(conversation, m.SenderID)
		present(&m, userName, claims.UserID, citizenID, citizenName, tenantName, senderTenant, claims.WorkspaceID, partyName)
		out = append(out, m)
		times = append(times, at)
	}
	if err := rows.Err(); err != nil {
		return nil, "", err
	}
	if after == nil {
		for i, j := 0, len(out)-1; i < j; i, j = i+1, j-1 {
			out[i], out[j] = out[j], out[i]
			times[i], times[j] = times[j], times[i]
		}
	}
	var next string
	switch {
	case after != nil && len(out) > 0:
		next = cursor{at: times[len(out)-1], id: out[len(out)-1].ID}.String()
	case after == nil && len(out) == limit:
		next = cursor{at: times[0], id: out[0].ID}.String()
	}
	return out, next, nil
}

// Post writes a message through post_message, then rings everybody else in
// the conversation. A bell that fails is logged; the message stands.
func (s *Store) Post(ctx context.Context, claims auth.UserClaims, conversation, body string, attachments []Attachment) (Message, error) {
	attachments, err := cleanAttachments(attachments)
	if err != nil {
		return Message{}, errBadRequest
	}
	var m Message
	var at time.Time
	err = s.db.QueryRow(ctx,
		`SELECT id::text, coalesce(sender_id::text, ''), as_tenant, body, attachments, created_at
		   FROM registry.post_message($1::uuid, $2, $3::jsonb)`,
		conversation, body, attachments).Scan(&m.ID, &m.SenderID, &m.AsTenant, &m.Body, &m.Attachments, &at)
	if err != nil {
		return Message{}, err
	}
	m.CreatedAt = stamp(at)
	m.SenderPeer = PeerOf(conversation, m.SenderID)

	var kind, citizenID, tenantName, myName, mySide string
	var where workspaces
	if err := s.db.QueryRow(ctx, `
		SELECT c.kind, coalesce(c.citizen_id::text, ''), t.name, coalesce((SELECT name FROM registry.users WHERE id = $2::uuid), ''),
		       c.tenant_id::text,
		       coalesce((SELECT h.id::text FROM registry.tenants h WHERE h.owner_user_id = c.citizen_id AND h.kind = 'personal'), ''),
		       coalesce(CASE WHEN c.tenant_id = $3::uuid THEN c.peer_tenant_id ELSE c.tenant_id END::text, ''),
		       coalesce((SELECT w.name FROM registry.tenants w WHERE w.id = $3::uuid AND w.kind = 'organisation'), '')
		  FROM registry.conversations c JOIN registry.tenants t ON t.id = c.tenant_id
		 WHERE c.id = $1::uuid`, conversation, claims.UserID, nullable(claims.WorkspaceID)).Scan(&kind, &citizenID, &tenantName, &myName,
		&where.org, &where.home, &where.other, &mySide); err != nil {
		slog.WarnContext(ctx, "messages: could not read the conversation to ring", "conversation", conversation, "error", err)
		return m, nil
	}
	m.SenderName = myName
	if m.AsTenant && kind != "partner" {
		m.StaffName = myName
	}
	if kind == "partner" {
		// Rung as the side written for: an organisation by its name, a person by theirs.
		// tenantName is c.tenant_id's, which may be the other side: a person is rung by their own name.
		where.partner = true
		tenantName = mySide
	}
	// The bells go after the answer: one statement per recipient would hold the POST for a large
	// organisation. The request's values (the guard's session) stay; its cancellation does not.
	ringCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), ringTimeout)
	async.Go("messages-ring", func() {
		defer cancel()
		if s.rings != nil {
			select {
			case s.rings <- struct{}{}:
				defer func() { <-s.rings }()
			case <-ringCtx.Done():
				slog.WarnContext(ringCtx, "messages: too many messages ringing; this one was not rung", "conversation", conversation, "message", m.ID)
				return
			}
		}
		s.ring(ringCtx, conversation, m, kind, citizenID, tenantName, myName, claims.UserID, where)
	})
	return m, nil
}

// ringTimeout bounds the bells of one message, rung after the POST has answered.
const ringTimeout = time.Minute

// workspaces are where a conversation is read: the organisation by its staff,
// the citizen's home by the citizen.
type workspaces struct {
	org, home string
	// other is a partner conversation's side the recipients read it from.
	other   string
	partner bool
}

// link opens the conversation in the workspace the recipient reads it from,
// so a notification followed from elsewhere can offer to switch there.
func (w workspaces) link(conversation, recipient, citizenID string) string {
	ws := w.org
	if w.partner {
		ws = w.other
	} else if recipient == citizenID {
		ws = w.home
	}
	if ws == "" {
		return "/account/messages?c=" + conversation
	}
	return "/account/messages?c=" + conversation + "&w=" + ws
}

// ring tells each recipient once per stretch of unread: the key carries the
// recipient's read mark, so a second reply before they look is the same
// notification (Notify is idempotent on the key) and the first one after they
// look is a new one.
func (s *Store) ring(ctx context.Context, conversation string, m Message, kind, citizenID, tenantName, myName, me string, where workspaces) {
	rows, err := s.db.Query(ctx, `SELECT user_id::text, last_read_at FROM registry.conversation_recipients($1::uuid)`, conversation)
	if err != nil {
		slog.WarnContext(ctx, "messages: could not list whom to ring", "conversation", conversation, "error", err)
		return
	}
	type recipient struct {
		id   string
		read time.Time
	}
	var to []recipient
	for rows.Next() {
		var r recipient
		if err := rows.Scan(&r.id, &r.read); err != nil {
			rows.Close()
			slog.WarnContext(ctx, "messages: could not read a recipient", "error", err)
			return
		}
		to = append(to, r)
	}
	rows.Close()

	name := myName
	if (kind == "org" && me != citizenID) || (kind == "partner" && tenantName != "") {
		name = tenantName
	}
	title := map[string]string{"mn": name, "en": name}
	if strings.TrimSpace(name) == "" {
		title = map[string]string{"mn": "Мессеж", "en": "Message"}
	}
	body := m.Body
	if utf8.RuneCountInString(body) > 140 {
		body = string([]rune(body)[:140])
	}
	for _, r := range to {
		n := nexus.Notification{
			UserID: r.id, App: "io.gerege.nexus.core", Kind: "message",
			// Microseconds, not seconds: a read and the next reply inside one
			// second would otherwise share a key and the reply would not ring.
			Key:   "msg:" + conversation + ":" + strconv.FormatInt(r.read.UnixMicro(), 10),
			Title: title,
			Body:  map[string]string{"mn": body, "en": body},
			Link:  where.link(conversation, r.id, citizenID),
		}
		if err := s.notify.Notify(ctx, n); err != nil {
			slog.WarnContext(ctx, "messages: could not ring", "conversation", conversation, "user", r.id, "error", err)
		}
	}
}

// Unread is how many of the workspace's conversations hold something from
// somebody else after the caller's read mark — conversations, not messages.
func (s *Store) Unread(ctx context.Context, claims auth.UserClaims) (int, error) {
	where, args, err := s.scope(ctx, claims)
	if err != nil {
		return 0, err
	}
	var n int
	err = s.db.QueryRow(ctx, `
		SELECT count(*) FROM (
		    SELECT c.id, c.last_message_at FROM registry.conversations c
		     WHERE `+where+` ORDER BY c.last_message_at DESC LIMIT `+strconv.Itoa(listLimit)+`) c
		  LEFT JOIN registry.conversation_participants p ON p.conversation_id = c.id AND p.user_id = $1::uuid
		 WHERE c.last_message_at > coalesce(p.last_read_at, 'epoch')
		   AND EXISTS (SELECT 1 FROM registry.messages m
		                WHERE m.conversation_id = c.id AND m.created_at > coalesce(p.last_read_at, 'epoch')
		                  AND m.sender_id IS DISTINCT FROM $1::uuid)`, args...).Scan(&n)
	return n, err
}

// Colleague is a member of the caller's organisation, to start a staff conversation with.
type Colleague struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Colleagues are the other active members of the caller's organisation; in a
// home there are none. The caller must be an active member themselves: the
// tenant policy alone would also show the rows of app.allowed_tenants.
func (s *Store) Colleagues(ctx context.Context, claims auth.UserClaims) ([]Colleague, error) {
	out := []Colleague{}
	if claims.WorkspaceID == "" {
		return out, nil
	}
	rows, err := s.db.Query(ctx, `
		SELECT u.id::text, coalesce(u.name, '')
		  FROM workspace.memberships m
		  JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation'
		  JOIN registry.users u ON u.id = m.user_id
		 WHERE m.tenant_id = $2::uuid AND m.active AND m.user_id <> $1::uuid
		   AND EXISTS (SELECT 1 FROM workspace.memberships me
		                WHERE me.tenant_id = $2::uuid AND me.user_id = $1::uuid AND me.active)
		 ORDER BY u.name, u.id
		 LIMIT 1000`, claims.UserID, claims.WorkspaceID)
	if err != nil {
		return nil, fmt.Errorf("list colleagues: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var c Colleague
		if err := rows.Scan(&c.ID, &c.Name); err != nil {
			return nil, fmt.Errorf("read a colleague: %w", err)
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// exec runs one of the definer functions that return nothing.
func (s *Store) exec(ctx context.Context, sql string, args ...any) error {
	_, err := s.db.Exec(ctx, sql, args...)
	return err
}
