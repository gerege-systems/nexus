/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operators

import (
	"context"
	"fmt"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/jackc/pgx/v5"
)

// AccountSummary is what the profile dashboard shows about the signed-in
// operator: who they are, and the two facts about the account that a
// dashboard is for — when they last got in, and whether eID can get them in
// next time.
type AccountSummary struct {
	ID          string     `json:"id"`
	Email       string     `json:"email"`
	Name        string     `json:"name"`
	Role        string     `json:"role"`
	CreatedAt   time.Time  `json:"created_at"`
	LastLoginAt *time.Time `json:"last_login_at"`
	EIDLinked   bool       `json:"eid_linked"`
}

// MyActivityResult is the profile dashboard: the account, its own last twenty
// audit rows, and how busy the week has been.
type MyActivityResult struct {
	Account          AccountSummary        `json:"account"`
	Activity         []operator.AuditEntry `json:"activity"`
	ActionsLast7Days int                   `json:"actions_last_7_days"`
}

// MyActivity is the caller's own trail and nothing else's. operator_audit has
// no row-level security (its protection is grants: append-only), so the
// operator_id filter here is the whole of that restriction.
func (s *Service) MyActivity(ctx context.Context, sess operator.Session) (MyActivityResult, error) {
	scoped := operator.Scoped(ctx)

	account := AccountSummary{
		ID: sess.ID, Email: sess.Email, Name: sess.Name, Role: string(sess.Role),
		EIDLinked: sess.EIDLinked,
	}
	// The last sign-in before this one: last_login_at is stamped by the
	// sign-in that opened this very session, so it always read "just now".
	if err := s.db.QueryRow(scoped,
		`SELECT a.created_at,
		        (SELECT l.created_at FROM operator.operator_audit l
		          WHERE l.operator_id = a.id AND l.action = 'operator.session.begin'
		          ORDER BY l.created_at DESC OFFSET 1 LIMIT 1)
		   FROM operator.operator_accounts a WHERE a.id = $1::uuid`, sess.ID).
		Scan(&account.CreatedAt, &account.LastLoginAt); err != nil {
		return MyActivityResult{}, fmt.Errorf("read the account: %w", err)
	}

	rows, err := s.db.Query(scoped,
		`SELECT `+operator.AuditColumns+`
		   FROM operator.operator_audit a
		  WHERE a.operator_id = $1::uuid
		  ORDER BY a.created_at DESC
		  LIMIT 20`, sess.ID)
	if err != nil {
		return MyActivityResult{}, fmt.Errorf("read the audit trail: %w", err)
	}
	activity, err := pgx.CollectRows(rows, pgx.RowToStructByPos[operator.AuditEntry])
	if err != nil {
		return MyActivityResult{}, fmt.Errorf("read an audit row: %w", err)
	}

	var last7Days int
	if err := s.db.QueryRow(scoped,
		`SELECT count(*) FROM operator.operator_audit
		  WHERE operator_id = $1::uuid AND created_at > now() - interval '7 days'
		    -- Signing in and out is not an action, and a refused sign-in is
		    -- somebody else's attempt recorded against this account.
		    AND action NOT LIKE 'operator.session.%'`, sess.ID).
		Scan(&last7Days); err != nil {
		return MyActivityResult{}, fmt.Errorf("count this week's actions: %w", err)
	}

	return MyActivityResult{Account: account, Activity: activity, ActionsLast7Days: last7Days}, nil
}
