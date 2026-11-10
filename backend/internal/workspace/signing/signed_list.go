package signing

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// SignedDocument is one PDF signed through the platform's e-ID rail, as
// «Баримтын сан» lists it.
type SignedDocument struct {
	SessionID        string    `json:"session_id"`
	FileName         string    `json:"file_name"`
	SignedAt         time.Time `json:"signed_at"`
	SignerName       string    `json:"signer_name,omitempty"`
	CertificateLevel string    `json:"certificate_level,omitempty"`
	OnBehalfOf       string    `json:"on_behalf_of,omitempty"`
	// Note is the reader's own description of it, written in the library.
	Note string `json:"note"`
	// VerifyURL is e-ID's verification page for it, when e-ID registered it.
	VerifyURL string `json:"verify_url,omitempty"`
	// Workspace is where it was signed: in a home's library a signature made in an organisation says so.
	Workspace string `json:"workspace"`
}

// libraryScope is whose signatures the library shows: in a home the owner's
// own, from every workspace; in an organisation everything signed in it.
type libraryScope struct {
	tenantID string // set: the organisation's
	userID   string // set: the person's, anywhere
}

func (sc libraryScope) where() (string, any) {
	if sc.userID != "" {
		return "s.signer_user_id = $1::uuid", sc.userID
	}
	return "s.tenant_id = $1::uuid", sc.tenantID
}

const signedFrom = `FROM workspace.esign_sign_sessions s
	JOIN registry.tenants t ON t.id = s.tenant_id
	WHERE s.state = 'completed' AND s.signed_pdf IS NOT NULL AND `

func (s *store) library(ctx context.Context, sc libraryScope) ([]SignedDocument, error) {
	cond, arg := sc.where()
	rows, err := s.db.Query(ctx,
		`SELECT s.id, s.file_name, COALESCE(s.completed_at, s.created_at), COALESCE(s.signer_name, ''),
		        COALESCE(s.certificate_level, ''), COALESCE(s.on_behalf_of_name, ''), t.name, s.note, s.verify_url `+
			signedFrom+cond+` ORDER BY s.completed_at DESC NULLS LAST LIMIT 500`, arg)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []SignedDocument{}
	for rows.Next() {
		var d SignedDocument
		if err := rows.Scan(&d.SessionID, &d.FileName, &d.SignedAt, &d.SignerName,
			&d.CertificateLevel, &d.OnBehalfOf, &d.Workspace, &d.Note, &d.VerifyURL); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

func (s *store) libraryPDF(ctx context.Context, sc libraryScope, id string) ([]byte, string, error) {
	cond, arg := sc.where()
	var pdf []byte
	var name string
	err := s.db.QueryRow(ctx, `SELECT s.signed_pdf, s.file_name `+signedFrom+cond+` AND s.id = $2`, arg, id).Scan(&pdf, &name)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, "", notFound("signed document not found")
	}
	return pdf, name, err
}

// setNote writes a library entry's description; false when it is not in scope.
func (s *store) setNote(ctx context.Context, sc libraryScope, id, note string) (bool, error) {
	cond, arg := sc.where()
	tag, err := s.db.Exec(ctx, `UPDATE workspace.esign_sign_sessions s SET note = $3
		FROM registry.tenants t WHERE t.id = s.tenant_id AND s.state = 'completed' AND s.signed_pdf IS NOT NULL AND `+
		cond+` AND s.id = $2`, arg, id, note)
	return tag.RowsAffected() == 1, err
}

// libraryScopeFor reads the caller's workspace: their own home, or an
// organisation where they hold permission.
func (m *Rails) libraryScopeFor(w http.ResponseWriter, r *http.Request, permission ...string) (libraryScope, string, Actor, bool) {
	need := PermRead
	if len(permission) > 0 {
		need = permission[0]
	}
	tenantID, actor, ok := m.require(w, r, need)
	if !ok {
		return libraryScope{}, "", actor, false
	}
	if actor.OwnHome {
		return libraryScope{userID: actor.UserID}, tenantID, actor, true
	}
	return libraryScope{tenantID: tenantID}, tenantID, actor, true
}

// signedListHandler is «Баримтын сан» (GET /esign/signed).
func (m *Rails) signedListHandler(w http.ResponseWriter, r *http.Request) {
	sc, _, _, ok := m.libraryScopeFor(w, r)
	if !ok {
		return
	}
	docs, err := m.store.library(r.Context(), sc)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	nexus.JSON(w, http.StatusOK, docs)
}

// signedDownloadHandler answers one library PDF (GET /esign/signed/{id}/download).
func (m *Rails) signedDownloadHandler(w http.ResponseWriter, r *http.Request) {
	sc, tenantID, actor, ok := m.libraryScopeFor(w, r)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if !sessionIDPattern.MatchString(id) {
		writeDomainError(w, badRequest("INVALID_SESSION_ID", "the signing session id is malformed"))
		return
	}
	pdf, name, err := m.store.libraryPDF(r.Context(), sc, id)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	m.log(r, logEntry{
		TenantID: tenantID, SessionID: id, Provider: ProviderEID,
		Action: ActionDownload, Outcome: OutcomeOK, ActorUserID: actor.UserID,
	})
	writePDF(w, signedName(name), pdf)
}

// signedNoteHandler writes a library entry's description (PUT /esign/signed/{id}/note,
// {"note": "..."}). In an organisation it takes the right to sign there.
func (m *Rails) signedNoteHandler(w http.ResponseWriter, r *http.Request) {
	sc, _, _, ok := m.libraryScopeFor(w, r, PermSign)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if !sessionIDPattern.MatchString(id) {
		writeDomainError(w, badRequest("INVALID_SESSION_ID", "the signing session id is malformed"))
		return
	}
	var body struct {
		Note string `json:"note"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&body); err != nil {
		writeDomainError(w, badRequest("INVALID_BODY", "expected {\"note\": \"...\"}"))
		return
	}
	note := strings.TrimSpace(body.Note)
	if utf8.RuneCountInString(note) > 500 {
		writeDomainError(w, badRequest("NOTE_TOO_LONG", "a note holds at most 500 characters"))
		return
	}
	found, err := m.store.setNote(r.Context(), sc, id, note)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	if !found {
		writeDomainError(w, notFound("signed document not found"))
		return
	}
	nexus.JSON(w, http.StatusOK, map[string]string{"note": note})
}
