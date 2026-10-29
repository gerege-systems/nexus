/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Reading the operator audit trail.
 *
 * Writing it is the console's own middleware, in internal/operator/operator:
 * every change an operator makes is one transaction with its audit row in it,
 * and neither half can be committed without the other. This is the screen that
 * reads what that wrote.
 */

package audit

import (
	"context"
	"fmt"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/jackc/pgx/v5"
)

// ListAudit reads the trail, newest first, optionally narrowed to one action or
// one target.
func (s *Service) ListAudit(ctx context.Context, action, targetType, targetID string) ([]operator.AuditEntry, error) {
	rows, err := s.db.Query(operator.Scoped(ctx),
		`SELECT `+operator.AuditColumns+`
		   FROM operator.operator_audit a
		  WHERE ($1 = '' OR a.action = $1)
		    AND ($2 = '' OR a.target_type = $2)
		    AND ($3 = '' OR a.target_id = $3)
		  ORDER BY a.created_at DESC
		  LIMIT $4`,
		action, targetType, targetID, operator.AuditPageSize)
	if err != nil {
		return nil, fmt.Errorf("control plane: read the audit trail: %w", err)
	}
	entries, err := pgx.CollectRows(rows, pgx.RowToStructByPos[operator.AuditEntry])
	if err != nil {
		return nil, fmt.Errorf("control plane: read an audit row: %w", err)
	}
	return entries, nil
}

// OperatorSummary is one row of the roster. No password state, no TOTP secret,
// no session tokens — the columns that would make this list worth stealing.
type OperatorSummary struct {
	operator.Operator
	DisabledAt  *time.Time `json:"disabled_at"`
	LastLoginAt *time.Time `json:"last_login_at"`
	CreatedAt   time.Time  `json:"created_at"`
	// Enrolled is whether the authenticator was ever confirmed. An account
	// where it was not cannot sign in, which the roster has to say: it is the
	// state a console-created operator sits in until somebody finishes the
	// enrolment, and it looks like a working account otherwise.
	Enrolled bool `json:"enrolled"`
}

// ListOperators is the roster: who can reach this console at all.
func (s *Service) ListOperators(ctx context.Context) ([]OperatorSummary, error) {
	ctx, cancel := context.WithTimeout(operator.Scoped(ctx), operator.QueryTimeout)
	defer cancel()

	rows, err := s.db.Query(ctx,
		`SELECT id::text, email, name, role, disabled_at, last_login_at, created_at,
		        totp_confirmed_at IS NOT NULL
		   FROM operator.operator_accounts
		  ORDER BY email`)
	if err != nil {
		return nil, fmt.Errorf("control plane: list the operators: %w", err)
	}
	defer rows.Close()

	operators := make([]OperatorSummary, 0, 8)
	for rows.Next() {
		var row OperatorSummary
		var role string
		if err := rows.Scan(&row.ID, &row.Email, &row.Name, &role,
			&row.DisabledAt, &row.LastLoginAt, &row.CreatedAt, &row.Enrolled); err != nil {
			return nil, fmt.Errorf("control plane: read an operator: %w", err)
		}
		row.Role = operator.Role(role)
		operators = append(operators, row)
	}
	return operators, rows.Err()
}
