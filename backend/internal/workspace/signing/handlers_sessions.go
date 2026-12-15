/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * e-ID qualified remote signing:
 *
 *   POST /esign/sign/init            upload, push the PIN2 prompt, return a
 *                                    verification code
 *   GET  /esign/sign/{id}            poll until completed / rejected / expired
 *   GET  /esign/sign/{id}/download   stream the PAdES-signed PDF
 *
 * The ceremony itself belongs to the platform's own signing packages
 * (internal/workspace/identity/eidmongolia over internal/platform/eid/sign): it talks to e-ID, holds
 * the document, checks session ownership and produces the PAdES output. What
 * lives here is the part the library has no view of — which tenant, which
 * document, which batch, and the audit trail.
 */

package signing

import (
	"bytes"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"

	"github.com/gerege-systems/eid-mongolia-sdk-go/eidlogin"
	kerneleid "github.com/gerege-systems/nexus/backend/internal/platform/eid"
	identityeid "github.com/gerege-systems/nexus/backend/internal/workspace/identity/eid"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eidmongolia"
	"github.com/go-chi/chi/v5"
)

// sessionIDPattern matches the identifier the library issues (32 lowercase
// hex). The browser validates it before polling, so a mistyped URL never
// reaches the database.
var sessionIDPattern = regexp.MustCompile(`^[a-f0-9]{32}$`)

// stateFromLibrary maps the library's vocabulary onto the platform's.
//
// The two differ in one word: the library says "running" where this app's
// stored state and its browser both say "pending". Mapping is cheaper than
// migrating a CHECK constraint on a live table and rewriting the polling view
// for a synonym.
func stateFromLibrary(state string) string {
	switch state {
	case eidmongolia.StateRunning:
		return SessionPending
	case eidmongolia.StateCompleted:
		return SessionCompleted
	case eidmongolia.StateRejected:
		return SessionRejected
	case eidmongolia.StateExpired:
		return SessionExpired
	default:
		return SessionFailed
	}
}

// signInitHandler starts a ceremony, from either a multipart upload or a JSON
// body naming a document already in the store.
func (m *Rails) signInitHandler(w http.ResponseWriter, r *http.Request) {
	tenantID, actor, ok := m.require(w, r, PermSign)
	if !ok {
		return
	}
	if !m.eid.Enabled() {
		writeDomainError(w, &Error{
			Code:    "EID_NOT_CONFIGURED",
			Message: config.EID().Name + " signing is not configured on this deployment",
			Status:  http.StatusServiceUnavailable,
		})
		return
	}

	_, policy, _, err := m.store.loadSettings(r.Context(), tenantID)
	if err != nil {
		writeDomainError(w, err)
		return
	}

	pdf, fileName, documentID, onBehalfOf, bodySignerID, err := m.readSignInput(r, tenantID, policy)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	if onBehalfOf != "" && !policy.AllowOnBehalfOf {
		writeDomainError(w, forbidden("this tenant does not allow signing on behalf of an organisation"))
		return
	}

	// Who signs. A linked e-ID account needs no input; anything else names the
	// citizen explicitly, and a typo there would push the PIN2 prompt at
	// somebody else's phone, so the value is validated rather than trusted.
	// r.FormValue only reaches a multipart body, so a JSON caller names the
	// signer in the payload instead. Without this the document-by-id route
	// could only ever sign as the linked account, and an unlinked one had no
	// way through at all.
	signerEtsi := actor.Etsi
	if raw := firstNonBlank(r.FormValue("signer_id"), bodySignerID); raw != "" {
		signerEtsi = kerneleid.PersonEtsi(raw)
	}
	if signerEtsi == "" {
		writeDomainError(w, badRequest("NO_SIGNER_IDENTITY",
			"this account is not linked to "+config.EID().Name+"; sign in with e-ID or supply signer_id"))
		return
	}
	if err := validateEtsi(signerEtsi); err != nil {
		writeDomainError(w, err)
		return
	}
	standing, err := m.store.signerStanding(r.Context(), tenantID, documentID, signerEtsi)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	self := signerEtsi == actor.Etsi
	signerName := actor.FullName
	if !self && actor.OwnHome {
		// A home has no members to hold a named signer to: the prompt would go
		// in the caller's name to whichever citizen's number was typed. A linked
		// account signs there only as itself; an unlinked one names its own
		// number only where the deployment allows it, and never a number that
		// is provably somebody else's account.
		switch {
		case actor.Etsi != "":
			writeDomainError(w, forbidden("in your own home you sign only as the "+config.EID().Name+" your account is linked to"))
			return
		case !settings.Bool(settings.SigningPersonalNamedSigner):
			writeDomainError(w, forbidden("sign in with "+config.EID().Name+" to sign in your own home"))
			return
		case standing.Known:
			writeDomainError(w, forbidden("that "+config.EID().Name+" belongs to another account"))
			return
		}
	}
	if !self && !actor.OwnHome {
		// The prompt lands on somebody else's phone in this organisation's
		// name, so it may only be somebody who belongs to it — not any
		// citizen whose registration number the caller can type.
		if !standing.Member {
			writeDomainError(w, forbidden("the signer must be a member of this organisation with a linked "+config.EID().Name))
			return
		}
		signerName = standing.Name
	}
	// Separation of duties: the uploader of a stored document, or the caller
	// for a file uploaded with this request, does not sign it.
	if !policy.AllowSelfSign && !actor.OwnHome && (standing.Uploader || (documentID == "" && self)) {
		writeDomainError(w, forbidden("this organisation does not let the uploader sign their own document"))
		return
	}
	regNo := civilIDFromEtsi(signerEtsi)

	marks, err := readMarks(r)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	// "auto": the stamp goes where the signer's turn puts it (eidsign autoStamp).
	auto := r.FormValue("appearance") == "auto"
	appearance, err := parseAppearance(strings.TrimPrefix(r.FormValue("appearance"), "auto"))
	if err != nil {
		writeDomainError(w, err)
		return
	}
	// A phone's browser (flow=web2app) opens e-ID's app itself and comes back
	// through the deployment's registered return page, marked flow=pdfsign.
	callback := ""
	if r.FormValue("flow") == "web2app" {
		if callback, err = identityeid.CallbackURL(url.Values{"flow": {"pdfsign"}}); err != nil {
			writeDomainError(w, err)
			return
		}
		callback = eidlogin.WithReturnHint(callback, r.UserAgent())
	}
	started, err := m.eid.SignPDF(r.Context(), eidmongolia.SignRequest{
		RegNo:         regNo,
		FullName:      signerName,
		FileName:      fileName,
		PDF:           pdf,
		OnBehalfOfOrg: onBehalfOf,
		Appearance:    appearance,
		// «Баталгаажуулалтын хуудсыг эхэнд»: e-ID's verification page first.
		VerifyPageFirst: r.FormValue("verify_page_first") == "true",
		CallbackURL:     callback,
		AutoStamp:       auto,
		Marks:           marks,
	})
	if err != nil {
		m.log(r, logEntry{
			TenantID: tenantID, DocumentID: documentID, Provider: ProviderEID,
			Action: ActionSignStart, Outcome: OutcomeFailed, RegNo: signerEtsi,
			ActorUserID: actor.UserID, Detail: err.Error(),
		})
		writeDomainError(w, translateEIDError(err))
		return
	}

	// The platform-side record. The document itself stays with the library for the
	// life of the ceremony, so this row is metadata only.
	session, err := m.store.createSession(r.Context(), newSession{
		ID:               started.SessionID,
		TenantID:         tenantID,
		DocumentID:       documentID,
		EIDSessionID:     started.SessionID,
		FileName:         started.Filename,
		DocumentHash:     started.DocumentHash,
		VerificationCode: started.VerificationCode,
		SignerUserID:     actor.UserID,
		SignerEtsi:       signerEtsi,
		SignerName:       signerName,
		OnBehalfOfEtsi:   onBehalfOf,
	})
	if err != nil {
		writeDomainError(w, err)
		return
	}

	m.log(r, logEntry{
		TenantID: tenantID, DocumentID: documentID, SessionID: started.SessionID,
		Provider: ProviderEID, Action: ActionSignStart, Outcome: OutcomeOK,
		RegNo: signerEtsi, ActorUserID: actor.UserID,
	})
	nexus.Audit(r.Context(), tenantID, actor.UserID, "esign.sign_started", "esign", map[string]any{
		"session_id": started.SessionID, "document_id": documentID, "on_behalf_of": onBehalfOf,
	})

	session.DeviceLink = started.DeviceLink
	nexus.JSON(w, http.StatusOK, session)
}

// readSignInput accepts either shape of request and returns the bytes to sign.
func (m *Rails) readSignInput(r *http.Request, tenantID string, policy Policy) (pdf []byte, fileName, documentID, onBehalfOf, signerID string, err error) {
	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/form-data") {
		r.Body = http.MaxBytesReader(nil, r.Body, maxUploadBody)
		if parseErr := r.ParseMultipartForm(8 << 20); parseErr != nil {
			return nil, "", "", "", "", tooLarge(policy)
		}
		file, header, formErr := r.FormFile("file")
		if formErr != nil {
			return nil, "", "", "", "", badRequest("MISSING_FILE", "a PDF file is required in the 'file' field")
		}
		defer func() { _ = file.Close() }()

		pdf, err = io.ReadAll(io.LimitReader(file, int64(policy.MaxUploadMB<<20)+1))
		if err != nil {
			return nil, "", "", "", "", badRequest("UNREADABLE_FILE", "the uploaded file could not be read")
		}
		if len(pdf) > policy.MaxUploadMB<<20 {
			return nil, "", "", "", "", tooLarge(policy)
		}
		if err = validatePDF(pdf); err != nil {
			return nil, "", "", "", "", err
		}
		fileName = sanitizeFileName(header.Filename)
		onBehalfOf = normalizeOrgEtsi(r.FormValue("onBehalfOf"))

		// A multipart ceremony may still attach to a stored document — and its
		// signature is then stored as that document's signed PDF, so the upload
		// has to be that document, byte for byte.
		if id := strings.TrimSpace(r.FormValue("document_id")); id != "" {
			stored, _, _, docErr := m.store.documentForSigning(r.Context(), tenantID, id)
			if docErr != nil {
				return nil, "", "", "", "", docErr
			}
			if !bytes.Equal(stored, pdf) {
				return nil, "", "", "", "", badRequest("DOCUMENT_MISMATCH", "the uploaded file is not the stored document")
			}
			documentID = id
		}
		return pdf, fileName, documentID, onBehalfOf, strings.TrimSpace(r.FormValue("signer_id")), nil
	}

	var req struct {
		DocumentID string `json:"document_id"`
		OnBehalfOf string `json:"on_behalf_of"`
		SignerID   string `json:"signer_id"`
	}
	if err = decodeJSON(r, &req); err != nil {
		return nil, "", "", "", "", err
	}
	if strings.TrimSpace(req.DocumentID) == "" {
		return nil, "", "", "", "", badRequest("MISSING_DOCUMENT", "upload a file or supply document_id")
	}

	pdf, _, title, err := m.store.documentForSigning(r.Context(), tenantID, req.DocumentID)
	if err != nil {
		return nil, "", "", "", "", err
	}
	doc, err := m.store.getDocument(r.Context(), tenantID, req.DocumentID)
	if err != nil {
		return nil, "", "", "", "", err
	}
	fileName = doc.FileName
	if fileName == "" {
		fileName = sanitizeFileName(title)
	}
	return pdf, fileName, doc.ID, normalizeOrgEtsi(req.OnBehalfOf), strings.TrimSpace(req.SignerID), nil
}

// firstNonBlank returns the first value that is not empty after trimming.
func firstNonBlank(values ...string) string {
	for _, v := range values {
		if trimmed := strings.TrimSpace(v); trimmed != "" {
			return trimmed
		}
	}
	return ""
}

func tooLarge(policy Policy) error {
	return &Error{
		Code:    "PAYLOAD_TOO_LARGE",
		Message: "the PDF exceeds the " + strconv.Itoa(policy.MaxUploadMB) + "MB limit",
		Status:  http.StatusRequestEntityTooLarge,
	}
}

// signStatusHandler is what the browser polls. The library is authoritative;
// the stored row is a cache of it kept for the log and the batch view.
func (m *Rails) signStatusHandler(w http.ResponseWriter, r *http.Request) {
	tenantID, actor, ok := m.require(w, r, PermSign)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if !sessionIDPattern.MatchString(id) {
		writeDomainError(w, badRequest("INVALID_SESSION_ID", "the signing session id is malformed"))
		return
	}

	// Only the member who started it: a poll is what moves a ceremony on.
	session, err := m.store.startedSession(r.Context(), tenantID, id, actor.UserID)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	if session.State != SessionPending && session.State != SessionStamping {
		// Terminal is a settled fact; re-asking would only add latency.
		nexus.JSON(w, http.StatusOK, session)
		return
	}

	settled, err := m.settle(r, tenantID, actor, session)
	if err != nil {
		// A transient upstream failure is not a verdict — the ceremony is still
		// open on the citizen's phone, and the browser treats an unchanged
		// answer as "keep waiting", which is correct.
		nexus.JSON(w, http.StatusOK, session)
		return
	}
	nexus.JSON(w, http.StatusOK, settled)
}

func (m *Rails) signDownloadHandler(w http.ResponseWriter, r *http.Request) {
	tenantID, actor, ok := m.require(w, r, PermSign)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if !sessionIDPattern.MatchString(id) {
		writeDomainError(w, badRequest("INVALID_SESSION_ID", "the signing session id is malformed"))
		return
	}

	pdf, fileName, err := m.store.sessionSignedPDF(r.Context(), tenantID, id, actor.UserID)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	m.log(r, logEntry{
		TenantID: tenantID, SessionID: id, Provider: ProviderEID,
		Action: ActionDownload, Outcome: OutcomeOK, ActorUserID: actor.UserID,
	})
	writePDF(w, signedName(fileName), pdf)
}

// signCancelHandler abandons a ceremony from this side. e-ID's own session is
// left to expire — the relying-party API has no cancel, and the citizen's phone
// stops mattering once the result is refused.
func (m *Rails) signCancelHandler(w http.ResponseWriter, r *http.Request) {
	tenantID, actor, ok := m.require(w, r, PermSign)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if !sessionIDPattern.MatchString(id) {
		writeDomainError(w, badRequest("INVALID_SESSION_ID", "the signing session id is malformed"))
		return
	}
	// Only the member who started it may give it up; anybody else's id is
	// answered as an unknown one, before anything is written.
	if _, err := m.store.startedSession(r.Context(), tenantID, id, actor.UserID); err != nil {
		writeDomainError(w, err)
		return
	}
	if err := m.store.failSession(r.Context(), tenantID, id, SessionFailed, "cancelled_by_user"); err != nil {
		writeDomainError(w, err)
		return
	}
	m.log(r, logEntry{
		TenantID: tenantID, SessionID: id, Provider: ProviderEID,
		Action: ActionSign, Outcome: OutcomeCancelled, ActorUserID: actor.UserID,
	})
	session, err := m.store.getSession(r.Context(), tenantID, id)
	if err != nil {
		writeDomainError(w, err)
		return
	}
	nexus.JSON(w, http.StatusOK, session)
}
