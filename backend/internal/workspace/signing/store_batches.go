/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

// ─── Batches ─────────────────────────────────────────────────────────────────

func (s *store) createBatch(ctx context.Context, tenantID, createdBy, name, provider string, documentIDs []string) (*Batch, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var batchID string
	var createdAt time.Time
	if err := tx.QueryRow(ctx,
		`INSERT INTO workspace.esign_batches (tenant_id, name, provider, created_by)
		 VALUES ($1, $2, $3, $4) RETURNING id::text, created_at`,
		tenantID, name, provider, nullable(createdBy)).Scan(&batchID, &createdAt); err != nil {
		return nil, err
	}

	// Every document in one statement, each at the position it was asked for.
	// The join re-asserts tenant ownership, so a caller cannot pull a document
	// from another tenant into their batch by guessing an id: a document that
	// is not this tenant's, is deleted or is already signed takes no position,
	// and the first such is the one the refusal names.
	rows, err := tx.Query(ctx,
		`INSERT INTO workspace.esign_batch_items (batch_id, document_id, "position")
		 SELECT $1::uuid, d.id, (asked.ord - 1)::integer
		   FROM unnest($2::text[]) WITH ORDINALITY AS asked(id, ord)
		   JOIN workspace.esign_documents d ON d.id = asked.id::uuid
		  WHERE d.tenant_id = $3::uuid AND d.deleted_at IS NULL AND d.status <> 'SIGNED'
		 RETURNING "position"`,
		batchID, documentIDs, tenantID)
	if err != nil {
		return nil, err
	}
	positions, err := pgx.CollectRows(rows, pgx.RowTo[int])
	if err != nil {
		return nil, err
	}
	if len(positions) != len(documentIDs) {
		placed := make(map[int]bool, len(positions))
		for _, position := range positions {
			placed[position] = true
		}
		for i, docID := range documentIDs {
			if !placed[i] {
				return nil, badRequest("INVALID_DOCUMENT",
					"document "+docID+" is not available for signing")
			}
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return s.getBatch(ctx, tenantID, batchID)
}

func (s *store) listBatches(ctx context.Context, tenantID string, limit, offset int) ([]Batch, int, error) {
	var total int
	if err := s.db.QueryRow(ctx, `SELECT COUNT(*) FROM workspace.esign_batches WHERE tenant_id = $1`, tenantID).Scan(&total); err != nil {
		return nil, 0, err
	}

	rows, err := s.db.Query(ctx,
		`SELECT b.id::text, b.name, b.provider, b.status, b.created_at, b.started_at, b.finished_at,
		        COUNT(i.id),
		        COUNT(*) FILTER (WHERE i.status = 'SIGNED'),
		        COUNT(*) FILTER (WHERE i.status = 'FAILED')
		   FROM workspace.esign_batches b
		   LEFT JOIN workspace.esign_batch_items i ON i.batch_id = b.id
		  WHERE b.tenant_id = $1
		  GROUP BY b.id
		  ORDER BY b.created_at DESC
		  LIMIT $2 OFFSET $3`, tenantID, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Batch, error) {
		var b Batch
		err := row.Scan(&b.ID, &b.Name, &b.Provider, &b.Status, &b.CreatedAt,
			&b.StartedAt, &b.FinishedAt, &b.Total, &b.Signed, &b.Failed)
		return b, err
	})
	if err != nil {
		return nil, 0, err
	}
	return list, total, nil
}

func (s *store) getBatch(ctx context.Context, tenantID, id string) (*Batch, error) {
	var b Batch
	err := s.db.QueryRow(ctx,
		`SELECT id::text, name, provider, status, created_at, started_at, finished_at
		   FROM workspace.esign_batches WHERE id = $1 AND tenant_id = $2`, id, tenantID).
		Scan(&b.ID, &b.Name, &b.Provider, &b.Status, &b.CreatedAt, &b.StartedAt, &b.FinishedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, notFound("batch not found")
	}
	if err != nil {
		return nil, err
	}

	rows, err := s.db.Query(ctx,
		`SELECT i.id::text, i.document_id::text, d.title, d.file_name, i.position, i.status,
		        COALESCE(i.session_id, ''), COALESCE(i.error, ''), i.signed_at
		   FROM workspace.esign_batch_items i
		   JOIN workspace.esign_documents d ON d.id = i.document_id
		  WHERE i.batch_id = $1
		  ORDER BY i.position`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	b.Items = make([]BatchItem, 0)
	for rows.Next() {
		var it BatchItem
		if err := rows.Scan(&it.ID, &it.DocumentID, &it.DocumentTitle, &it.FileName,
			&it.Position, &it.Status, &it.SessionID, &it.Error, &it.SignedAt); err != nil {
			return nil, err
		}
		b.Items = append(b.Items, it)
		b.Total++
		switch it.Status {
		case ItemSigned:
			b.Signed++
		case ItemFailed:
			b.Failed++
		}
	}
	return &b, rows.Err()
}

func (s *store) setBatchStatus(ctx context.Context, tenantID, id, status string) error {
	var timeColumn string
	switch status {
	case BatchRunning:
		timeColumn = ", started_at = COALESCE(started_at, NOW())"
	case BatchCompleted, BatchFailed, BatchCancelled:
		timeColumn = ", finished_at = NOW()"
	}
	tag, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_batches SET status = $1`+timeColumn+`
		  WHERE id = $2 AND tenant_id = $3`, status, id, tenantID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return notFound("batch not found")
	}
	return nil
}

func (s *store) setBatchItem(ctx context.Context, itemID, status, sessionID, errMessage string) error {
	var signedAt *time.Time
	if status == ItemSigned {
		now := time.Now()
		signedAt = &now
	}
	_, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_batch_items
		    SET status = $1, session_id = COALESCE($2, session_id), error = $3, signed_at = $4
		  WHERE id = $5`,
		status, nullable(sessionID), nullable(errMessage), signedAt, itemID)
	return err
}
