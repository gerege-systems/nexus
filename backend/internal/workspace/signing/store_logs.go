/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
)

// ─── Signature log ───────────────────────────────────────────────────────────

type logEntry struct {
	TenantID      string
	DocumentID    string
	DocumentTitle string
	SessionID     string
	Provider      string
	Action        string
	Outcome       string
	RegNo         string
	PhoneNo       string
	FirstName     string
	LastName      string
	ActorUserID   string
	Detail        string
}

// recordLog is best effort. A failure to write the audit row must not fail the
// signature that was already made — the signed document is the record of
// consequence, and losing the log line is the lesser harm. It is still logged
// upstream by the caller.
func (s *store) recordLog(ctx context.Context, in logEntry) error {
	_, err := s.db.Exec(ctx,
		`INSERT INTO workspace.esign_signature_logs
		     (tenant_id, document_id, document_title, session_id, provider, action, outcome,
		      reg_no, phone_no, first_name, last_name, actor_user_id, detail)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		in.TenantID, nullable(in.DocumentID), nullable(in.DocumentTitle), nullable(in.SessionID),
		defaulted(in.Provider, ProviderEID), in.Action, defaulted(in.Outcome, OutcomeOK),
		nullable(in.RegNo), nullable(in.PhoneNo), nullable(in.FirstName), nullable(in.LastName),
		nullable(in.ActorUserID), nullable(in.Detail))
	return err
}

func (s *store) listLogs(ctx context.Context, tenantID string, q LogQuery) ([]SignatureLog, int, error) {
	where := []string{"tenant_id = $1"}
	args := []any{tenantID}

	add := func(clause string, value any) {
		args = append(args, value)
		where = append(where, fmt.Sprintf(clause, len(args)))
	}
	if q.Action != "" {
		add("action = $%d", q.Action)
	}
	if q.Outcome != "" {
		add("outcome = $%d", q.Outcome)
	}
	if q.Provider != "" {
		add("provider = $%d", q.Provider)
	}
	if q.DocumentID != "" {
		add("document_id = $%d", q.DocumentID)
	}
	if q.From != nil {
		add("created_at >= $%d", *q.From)
	}
	if q.To != nil {
		add("created_at <= $%d", *q.To)
	}
	if q.Search != "" {
		args = append(args, "%"+strings.ToLower(q.Search)+"%")
		where = append(where, fmt.Sprintf(
			"(lower(COALESCE(reg_no,'')) LIKE $%d OR lower(COALESCE(first_name,'')) LIKE $%d "+
				"OR lower(COALESCE(last_name,'')) LIKE $%d OR lower(COALESCE(document_title,'')) LIKE $%d)",
			len(args), len(args), len(args), len(args)))
	}
	clause := strings.Join(where, " AND ")

	var total int
	if err := s.db.QueryRow(ctx, `SELECT COUNT(*) FROM workspace.esign_signature_logs WHERE `+clause, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	args = append(args, q.Limit, q.Offset)
	rows, err := s.db.Query(ctx,
		`SELECT id::text, tenant_id::text, COALESCE(document_id::text, ''), COALESCE(document_title, ''),
		        COALESCE(session_id, ''), provider, action, outcome, COALESCE(reg_no, ''),
		        COALESCE(phone_no, ''), COALESCE(first_name, ''), COALESCE(last_name, ''),
		        COALESCE(detail, ''), created_at
		   FROM workspace.esign_signature_logs WHERE `+clause+`
		  ORDER BY created_at DESC
		  LIMIT $`+fmt.Sprint(len(args)-1)+` OFFSET $`+fmt.Sprint(len(args)), args...)
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[SignatureLog])
	if err != nil {
		return nil, 0, err
	}
	return list, total, nil
}
