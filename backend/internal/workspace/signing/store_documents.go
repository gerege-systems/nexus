/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
	"github.com/gerege-systems/nexus/backend/internal/workspace/quota"
	"github.com/jackc/pgx/v5"
)

// documentColumns is the projection every document listing shares. Blob
// columns are deliberately absent: a listing that selected original_pdf would
// pull megabytes per row across the wire to render a table of filenames.
const documentColumns = `
	id::text, tenant_id::text, title, file_name, status, provider, page_count, byte_size,
	COALESCE(checksum, ''), COALESCE(signer_name, ''), COALESCE(signer_reg_no, ''),
	COALESCE(signer_phone, ''), COALESCE(signer_etsi, ''), COALESCE(on_behalf_of_name, ''),
	COALESCE(certificate_level, ''), signed_at, created_at`

func scanDocument(row pgx.Row) (*Document, error) {
	var d Document
	err := row.Scan(&d.ID, &d.TenantID, &d.Title, &d.FileName, &d.Status, &d.Provider,
		&d.PageCount, &d.ByteSize, &d.Checksum, &d.SignerName, &d.SignerRegNo,
		&d.SignerPhone, &d.SignerEtsi, &d.OnBehalfOfName, &d.CertificateLevl,
		&d.SignedAt, &d.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &d, nil
}

// ─── Documents ───────────────────────────────────────────────────────────────

func (s *store) listDocuments(ctx context.Context, tenantID, status, search string, limit, offset int) ([]Document, int, error) {
	where := []string{"tenant_id = $1", "deleted_at IS NULL"}
	args := []any{tenantID}

	if status != "" {
		args = append(args, status)
		where = append(where, fmt.Sprintf("status = $%d", len(args)))
	}
	if search != "" {
		args = append(args, "%"+strings.ToLower(search)+"%")
		where = append(where, fmt.Sprintf("(lower(title) LIKE $%d OR lower(file_name) LIKE $%d)", len(args), len(args)))
	}
	clause := strings.Join(where, " AND ")

	var total int
	if err := s.db.QueryRow(ctx, `SELECT COUNT(*) FROM workspace.esign_documents WHERE `+clause, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	args = append(args, limit, offset)
	rows, err := s.db.Query(ctx, `SELECT `+documentColumns+`
		FROM workspace.esign_documents WHERE `+clause+`
		ORDER BY created_at DESC
		LIMIT $`+fmt.Sprint(len(args)-1)+` OFFSET $`+fmt.Sprint(len(args)), args...)
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Document, error) {
		d, err := scanDocument(row)
		if err != nil {
			return Document{}, err
		}
		return *d, nil
	})
	if err != nil {
		return nil, 0, err
	}
	return list, total, nil
}

func (s *store) getDocument(ctx context.Context, tenantID, id string) (*Document, error) {
	doc, err := scanDocument(s.db.QueryRow(ctx,
		`SELECT `+documentColumns+` FROM workspace.esign_documents
		 WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`, id, tenantID))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, notFound("document not found")
	}
	return doc, err
}

func (s *store) createDocument(ctx context.Context, tenantID, uploadedBy, title, fileName, checksum string, pageCount uint, pdf []byte) (*Document, error) {
	// The organisation's storage limit, where one is set and enforced. It is
	// checked wherever a file is kept — here and in the modules' file store
	// (internal/workspace/files) — and it is a check rather than a
	// cleanup because refusing an upload is recoverable and deleting one is
	// not.
	if err := quota.Storage(ctx, s.db, tenantID, int64(len(pdf))); err != nil {
		return nil, badRequest("storage_limit_reached",
			"Байгууллагын хадгалалтын хязгаар дүүрсэн байна: "+err.Error())
	}
	// uploadedBy is nullable: a document can be created by a service token
	// that has no user row behind it.
	var uploader *string
	if uploadedBy != "" {
		uploader = &uploadedBy
	}
	return scanDocument(s.db.QueryRow(ctx,
		`INSERT INTO workspace.esign_documents
		     (tenant_id, title, file_name, page_count, original_pdf, checksum, byte_size, uploaded_by)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		 RETURNING `+documentColumns,
		tenantID, title, fileName, pageCount, pdf, checksum, len(pdf), uploader))
}

// documentPDF reads one blob. variant selects original or signed.
func (s *store) documentPDF(ctx context.Context, tenantID, id, variant string) ([]byte, string, error) {
	column := "original_pdf"
	if variant == "signed" {
		column = "signed_pdf"
	}
	var pdf []byte
	var fileName string
	// The column name is chosen from a closed set above and never interpolated
	// from caller input.
	err := s.db.QueryRow(ctx,
		`SELECT `+column+`, file_name FROM workspace.esign_documents
		 WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`, id, tenantID).Scan(&pdf, &fileName)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, "", notFound("document not found")
	}
	if err != nil {
		return nil, "", err
	}
	if len(pdf) == 0 {
		return nil, "", notFound("this document has no " + variant + " copy")
	}
	return pdf, fileName, nil
}

// documentForSigning loads the bytes and asserts the document is still
// signable, in a single round trip.
func (s *store) documentForSigning(ctx context.Context, tenantID, id string) ([]byte, string, string, error) {
	var pdf []byte
	var status, title string
	err := s.db.QueryRow(ctx,
		`SELECT original_pdf, status, title FROM workspace.esign_documents
		 WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`, id, tenantID).Scan(&pdf, &status, &title)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, "", "", notFound("document not found")
	}
	if err != nil {
		return nil, "", "", err
	}
	if status == StatusSigned {
		return nil, "", "", s.alreadySigned(ctx, tenantID, id)
	}
	return pdf, status, title, nil
}

// markSigned records the outcome of a completed ceremony on the document and
// returns the time the database wrote it.
//
// The HSM rail ends here; an e-ID ceremony writes the same UPDATE inside the
// transaction that completes it (completeSigned). Each counts
// documents_signed_total where its write is decided, so the handlers do not
// have to agree on when a ceremony counts as finished.
//
// It is conditional: a document that is already SIGNED is left exactly as it
// is and the caller gets an *AlreadySignedError carrying it. Two requests can
// both pass documentForSigning and both reach the HSM — a browser retrying a
// response it never received is the usual pair — and the second must not
// overwrite the first signature with another one.
func (s *store) markSigned(ctx context.Context, tenantID, id string, in signedDocument) (time.Time, error) {
	signedAt, err := s.writeSigned(ctx, tenantID, id, in)
	// A document somebody else signed first is not a failed signature; it is
	// not this one's to count either way.
	var already *AlreadySignedError
	if !errors.As(err, &already) {
		telemetry.RecordDocumentSigned(in.Provider, err == nil)
	}
	return signedAt, err
}

func (s *store) writeSigned(ctx context.Context, tenantID, id string, in signedDocument) (time.Time, error) {
	signedAt, written, err := signDocument(ctx, s.db, tenantID, id, in)
	if err != nil {
		return time.Time{}, err
	}
	if !written {
		// Nothing moved: the document is gone, belongs to somebody else, or
		// was signed in the meantime. Only the last is a conflict.
		return time.Time{}, s.alreadySigned(ctx, tenantID, id)
	}
	return signedAt, nil
}

// rowQuerier is what one statement needs of the pool or of a transaction, so
// the same UPDATE marks a document signed on either.
type rowQuerier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// signDocument is the one UPDATE that marks a document signed, run on q: the
// pool for the HSM rail, the ceremony's transaction for e-ID (completeSigned).
// It reports false, having written nothing, when this organisation has no
// live, unsigned document of that id.
func signDocument(ctx context.Context, q rowQuerier, tenantID, id string, in signedDocument) (time.Time, bool, error) {
	// signed_at is the database's clock, not the replica's: it is evidence,
	// and two replicas with drifting clocks would order signatures wrongly.
	var signedAt time.Time
	err := q.QueryRow(ctx,
		`UPDATE workspace.esign_documents SET
		     status = 'SIGNED', provider = $1, signed_pdf = $2, signature_image = COALESCE($3, signature_image),
		     signer_name = $4, signer_reg_no = $5, signer_phone = $6, signer_etsi = $7,
		     on_behalf_of_etsi = $8, on_behalf_of_name = $9, certificate_level = $10, signed_at = now()
		 WHERE id = $11 AND tenant_id = $12 AND deleted_at IS NULL AND status <> 'SIGNED'
		 RETURNING signed_at`,
		in.Provider, in.SignedPDF, in.SignatureImage, in.SignerName, in.SignerRegNo,
		in.SignerPhone, nullable(in.SignerEtsi), nullable(in.OnBehalfOfEtsi),
		nullable(in.OnBehalfOfName), nullable(in.CertificateLevel), id, tenantID).Scan(&signedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, false, nil
	}
	if err != nil {
		return time.Time{}, false, fmt.Errorf("esign: record the signature: %w", err)
	}
	return signedAt, true, nil
}

// alreadySigned explains why a document cannot be signed: not found, or signed
// already — in which case the answer carries the document as it stands, so a
// client retrying a lost response learns the outcome instead of an error.
func (s *store) alreadySigned(ctx context.Context, tenantID, id string) error {
	doc, err := s.getDocument(ctx, tenantID, id)
	if err != nil {
		return err
	}
	if doc.Status == StatusSigned {
		return &AlreadySignedError{Document: doc}
	}
	return conflict("NOT_SIGNABLE", "Энэ баримтыг одоогийн төлөвт нь гарын үсэг зурах боломжгүй.")
}

type signedDocument struct {
	Provider         string
	SignedPDF        []byte
	SignatureImage   []byte
	SignerName       string
	SignerRegNo      string
	SignerPhone      string
	SignerEtsi       string
	OnBehalfOfEtsi   string
	OnBehalfOfName   string
	CertificateLevel string
}

// softDeleteDocument archives rather than removes. A signed PDF is evidence,
// and a tenant clearing their list must not destroy it.
func (s *store) softDeleteDocument(ctx context.Context, tenantID, id string) error {
	tag, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_documents SET deleted_at = NOW()
		 WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`, id, tenantID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return notFound("document not found")
	}
	return nil
}
