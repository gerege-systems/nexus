/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The PDF signing rails. There are two:
 *
 *   HSM — Gerege eSign hardware module. The citizen proves a certificate with
 *         phone + civil ID, draws a signature, and the HSM stamps it. Fully
 *         synchronous.
 *
 *   EID — e-ID qualified remote signing. The citizen's own device holds
 *         the private key and approves with PIN2, so the ceremony is
 *         asynchronous: start, show a verification code, poll, download.
 *
 * The rails are not interchangeable in law. Only the e-ID rail produces a
 * qualified electronic signature, which is why it is the default and why a
 * tenant can switch the HSM off entirely from the signing policy.
 *
 * This is not an app. It was folded into the `documents` app by migration
 * 00058, and that app left the core on 2026-11-07 (docs/APPS.md §0): the rail
 * is the platform's own, with its own permissions (signing.*). It registers no module, answers no ID(), Menus() or
 * Permissions(), and appears in no catalogue or manifest. What kept it looking
 * like one was a directory under internal/apps, a type called `Module` and a
 * method called `RegisterRoutes` — three imitations of a contract it does not
 * implement, and the reason the boundaries test needed an exception to allow
 * `documents` to import it. The precedent is internal/console/staterail: the
 * platform builds the value, so the type is the platform's.
 */

package signing

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"mime"
	"net/http"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/hsm"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eidmongolia"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
)

// Filing a signed PDF outside the platform was here until 2026-08-27.
//
// A FileExporter interface, a field on Rails, a call after every ceremony and
// POST /esign/documents/{id}/export. All four went with the connectors on
// 2026-08-27. The connectors came back to the core on 2026-10-14
// (internal/workspace/integration, 00147); the export did not — nothing asked
// for it, and the rail does not reach into a sibling package to file a PDF.
//
// What the rail still does is the whole of what it is for: make the signature,
// keep the signed PDF, and answer /esign/sign/{id}/download with it. Anything
// that wants that PDF somewhere else fetches it and puts it there.

type Rails struct {
	db    nexus.DB
	store *store
	hsm   *hsm.EsignService
	eid   *eidmongolia.Service
	perms nexus.PermissionStore
	// mounted makes Mount once-only: the platform mounts the rails, and an app
	// that also calls Mount must not panic on chi's duplicate route.
	mounted sync.Once
}

// New builds the PDF rails. It does not register a module, and that is the
// whole of what changed when the two cards became one.
func New(p nexus.Platform, hsm *hsm.EsignService, eid *eidmongolia.Service) *Rails {
	db := p.DB()
	m := &Rails{
		db:    db,
		store: &store{db: db},
		hsm:   hsm,
		eid:   eid,
		perms: p.Permissions(),
	}
	registerReports()
	return m
}

func (m *Rails) Mount(r chi.Router, tenantAuthMiddleware func(http.Handler) http.Handler) {
	m.mounted.Do(func() { m.mount(r, tenantAuthMiddleware) })
}

func (m *Rails) mount(r chi.Router, tenantAuthMiddleware func(http.Handler) http.Handler) {
	r.Route("/api/v1/esign", func(er chi.Router) {
		er.Use(tenantAuthMiddleware)
		// Not for an operator acting as somebody. A signature is the person's
		// act at the e-ID CA — the push lands on their phone in their name,
		// the certificate checked is theirs — and none of it is the
		// organisation's work an impersonation was granted to look at.
		er.Use(auth.RefuseImpersonated)

		// The document store's intake, listing and download went on 2026-11-20:
		// documents are a distribution's business, not the platform's (docs/APPS.md §0).
		// A ceremony takes its PDF in the request (/sign/init); the rows already in
		// esign_documents can still be signed below and through document_id.

		// HSM rail
		er.Post("/cert/check", m.checkCertHandler)
		er.Post("/documents/{id}/sign", m.signDocumentHandler)

		// e-ID rail. The paths mirror the reference contract so the
		// signing view is portable between deployments.
		// «Баримтын сан»: a home's own signatures from everywhere, an organisation's all.
		er.Get("/signed", m.signedListHandler)
		er.Get("/signed/{id}/download", m.signedDownloadHandler)
		er.Put("/signed/{id}/note", m.signedNoteHandler)
		er.Post("/sign/init", m.signInitHandler)
		er.Get("/sign/{id}", m.signStatusHandler)
		er.Get("/sign/{id}/download", m.signDownloadHandler)
		er.Post("/sign/{id}/cancel", m.signCancelHandler)
		er.Get("/organizations", m.organizationsHandler)

		// Signature log
		er.Get("/logs", m.listLogsHandler)
		er.Get("/logs/export", m.exportLogsHandler)

		// Batch signing
		er.Get("/batches", m.listBatchesHandler)
		er.Post("/batches", m.createBatchHandler)
		er.Get("/batches/{id}", m.getBatchHandler)
		er.Post("/batches/{id}/run", m.runBatchHandler)
		er.Post("/batches/{id}/cancel", m.cancelBatchHandler)

		// Configuration
		er.Get("/settings", m.getSettingsHandler)
		er.Put("/settings/placement", m.updatePlacementHandler)
		er.Put("/settings/policy", m.updatePolicyHandler)
		er.Post("/settings/hsm/test", m.testHSMHandler)
	})
}

// ─── Request guards ──────────────────────────────────────────────────────────

// actorFrom resolves the caller into registry.permissions and, when their account is
// linked, their e-ID signing identity. It is the single place authorisation
// context is built, so no handler can forget to apply it.
func (m *Rails) actorFrom(r *http.Request) (string, Actor, error) {
	tenantID, err := nexus.WorkspaceID(r.Context())
	if err != nil {
		return "", Actor{}, &Error{Code: "UNAUTHORIZED", Message: "unauthorized", Status: http.StatusUnauthorized}
	}
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		return "", Actor{}, &Error{Code: "UNAUTHORIZED", Message: "unauthorized", Status: http.StatusUnauthorized}
	}

	actor := Actor{UserID: claims.UserID, Email: claims.Email, IsAdmin: claims.IsAdmin}
	// A person's own home has no roles: there they sign, read and manage their own documents.
	if !actor.IsAdmin {
		if own, err := m.store.ownsHome(r.Context(), tenantID, claims.UserID); err != nil {
			return "", Actor{}, err
		} else if own {
			actor.IsAdmin, actor.OwnHome = true, true
		}
	}
	if !actor.IsAdmin {
		perms, err := m.perms.GetUserPermissions(r.Context(), tenantID, claims.UserID)
		if err != nil {
			return "", Actor{}, err
		}
		actor.Perms = perms
	}

	// A missing e-ID link is normal — password and DAN accounts have none — so
	// a lookup failure degrades the actor rather than failing the request.
	if identity, err := m.store.eidIdentityFor(r.Context(), claims.UserID); err == nil && identity != nil {
		actor.Etsi = identity.PersonEtsi
		actor.DocumentNumber = identity.DocumentNumber
		actor.FullName = strings.TrimSpace(identity.Surname + " " + identity.GivenName)
	} else if err != nil {
		slog.Warn("esign: could not read e-ID identity", "user_id", claims.UserID, "error", err)
	}

	return tenantID, actor, nil
}

// require is the guard every handler starts with. The platform's app gate only
// checks that the module is installed for the tenant; the three permissions
// this module declares mean nothing unless asserted here.
func (m *Rails) require(w http.ResponseWriter, r *http.Request, permission string) (string, Actor, bool) {
	tenantID, actor, err := m.actorFrom(r)
	if err != nil {
		writeDomainError(w, err)
		return "", Actor{}, false
	}
	if !actor.can(permission) {
		writeDomainError(w, forbidden("permission "+permission+" is required"))
		return "", Actor{}, false
	}
	return tenantID, actor, true
}

// log records an auditable event. Failures are logged and swallowed: losing an
// audit row must never fail a signature that has already been made, because
// the signed document is the record of consequence.
func (m *Rails) log(r *http.Request, entry logEntry) {
	m.logContext(r.Context(), entry)
}

// logContext is log for work no request is waiting on.
func (m *Rails) logContext(ctx context.Context, entry logEntry) {
	if err := m.store.recordLog(ctx, entry); err != nil {
		slog.Error("esign: could not write the signature log",
			"action", entry.Action, "outcome", entry.Outcome, "error", err)
	}
}

// ─── Responses ───────────────────────────────────────────────────────────────

// writeDomainError maps a domain error onto its status and machine code. An
// unrecognised error is reported as a generic internal failure and logged,
// rather than having its text — which may quote an upstream body carrying
// citizen identifiers — echoed to the browser.
func writeDomainError(w http.ResponseWriter, err error) {
	var signed *AlreadySignedError
	if errors.As(err, &signed) {
		// The outcome, not the signer: a retrying client needs to know the
		// document is signed and when, and no more of who signed it.
		nexus.JSON(w, http.StatusConflict, map[string]any{
			"error": "Энэ баримт аль хэдийн баталгаажсан байна.", "code": "ALREADY_SIGNED",
			"document": map[string]any{
				"id": signed.Document.ID, "status": signed.Document.Status, "signed_at": signed.Document.SignedAt,
			},
		})
		return
	}
	var domain *Error
	if errors.As(err, &domain) {
		status := domain.Status
		if status == 0 {
			status = http.StatusBadRequest
		}
		nexus.JSON(w, status, map[string]string{"error": domain.Message, "code": domain.Code})
		return
	}
	slog.Error("esign: unhandled error", "error", err)
	nexus.JSON(w, http.StatusInternalServerError, map[string]string{
		"error": "internal error", "code": "INTERNAL",
	})
}

// ─── Query helpers ───────────────────────────────────────────────────────────

func pagination(r *http.Request, defaultLimit int) (limit, offset int) {
	limit = defaultLimit
	if raw := r.URL.Query().Get("limit"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 {
			limit = n
		}
	}
	if limit > maxPageSize {
		limit = maxPageSize
	}
	if raw := r.URL.Query().Get("offset"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 {
			offset = n
		}
	}
	return limit, offset
}

// parseTime accepts a date or a full RFC3339 timestamp, so a date picker and
// an API client can both filter the log.
func parseTime(raw string) *time.Time {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}
	for _, layout := range []string{time.RFC3339, "2006-01-02"} {
		if t, err := time.Parse(layout, raw); err == nil {
			return &t
		}
	}
	return nil
}

func decodeJSON(r *http.Request, out any) error {
	if err := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20)).Decode(out); err != nil {
		return badRequest("INVALID_BODY", "the request body is not valid JSON")
	}
	return nil
}

// ─── PDF helpers ─────────────────────────────────────────────────────────────

// validatePDF rejects anything that is not a PDF before it reaches the signing
// service. The magic-number check is cheap and stops the obvious case — an
// image or an archive renamed .pdf — from becoming a confusing upstream error
// minutes later during a signing ceremony.
func validatePDF(pdf []byte) error {
	if len(pdf) < 5 || string(pdf[:5]) != "%PDF-" {
		return badRequest("NOT_A_PDF", "the file is not a valid PDF document")
	}
	// A PDF without a trailer is truncated, which the signing service accepts
	// and then produces an unopenable result from.
	if !strings.Contains(string(pdf[max(0, len(pdf)-2048):]), "%%EOF") {
		return badRequest("TRUNCATED_PDF", "the PDF appears to be truncated or corrupt")
	}
	return nil
}

// unsafeFileName strips anything that could escape a directory or break a
// Content-Disposition header.
var unsafeFileName = regexp.MustCompile(`[^\p{L}\p{N}._\- ]+`)

func sanitizeFileName(name string) string {
	name = filepath.Base(strings.TrimSpace(name))
	name = unsafeFileName.ReplaceAllString(name, "")
	name = strings.TrimSpace(strings.Trim(name, "."))
	if name == "" {
		return "document.pdf"
	}
	if !strings.HasSuffix(strings.ToLower(name), ".pdf") {
		name += ".pdf"
	}
	if len([]rune(name)) > 120 {
		name = string([]rune(name)[:116]) + ".pdf"
	}
	return name
}

func signedName(fileName string) string {
	base := strings.TrimSuffix(fileName, filepath.Ext(fileName))
	return base + "-signed.pdf"
}

// writePDF streams a document with a header that survives non-ASCII names.
// A bare filename= with Cyrillic in it is mangled by every browser, so the
// RFC 5987 filename* form carries the real name and the ASCII fallback keeps
// older clients working.
func writePDF(w http.ResponseWriter, fileName string, pdf []byte) {
	ascii := strings.Map(func(r rune) rune {
		if r < 32 || r > 126 || r == '"' || r == '\\' {
			return '_'
		}
		return r
	}, fileName)

	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Length", strconv.Itoa(len(pdf)))
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Disposition",
		`attachment; filename="`+ascii+`"; filename*=`+mime.BEncoding.Encode("UTF-8", fileName))
	_, _ = w.Write(pdf)
}

// decodeLargeJSON reads an intake body. The cap allows for base64 inflating
// the PDF by a third plus the surrounding JSON.
func decodeLargeJSON(r *http.Request, out any) error {
	r.Body = http.MaxBytesReader(nil, r.Body, maxUploadBody)
	if err := json.NewDecoder(r.Body).Decode(out); err != nil {
		return badRequest("INVALID_BODY", "the request body is not valid JSON or exceeds the size limit")
	}
	return nil
}
