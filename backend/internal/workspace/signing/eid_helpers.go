/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"errors"
	"net/http"
	"regexp"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"

	eidsign "github.com/gerege-systems/nexus/backend/internal/platform/eid/sign"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"

	kerneleid "github.com/gerege-systems/nexus/backend/internal/platform/eid"
)

// organizationsHandler lists the organisations the signer may act for.
func (m *Rails) organizationsHandler(w http.ResponseWriter, r *http.Request) {
	_, actor, ok := m.require(w, r, PermSign)
	if !ok {
		return
	}
	if actor.Etsi == "" {
		// Not an error: an unlinked account simply has nothing to represent.
		nexus.JSON(w, http.StatusOK, []any{})
		return
	}
	orgs, err := m.eid.Representations(r.Context(), actor.Etsi)
	if err != nil {
		// The dropdown is an enhancement; failing it would block signing for a
		// permission the relying party may not even hold.
		nexus.JSON(w, http.StatusOK, []any{})
		return
	}
	nexus.JSON(w, http.StatusOK, orgs)
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

// translateEIDError turns an upstream failure into something a citizen can act
// on, without echoing an upstream body that may carry identifiers.
func translateEIDError(err error) error {
	// The library's own answers first, matched exactly. The text search below
	// stays for what comes from e-ID itself — a status line, a message this
	// platform did not write — where there is nothing to match on but words.
	switch {
	case errors.Is(err, eidsign.ErrBadDocument):
		// A document already in the store may be up to the tenant's upload
		// limit; e-ID's stamp endpoint takes less, so this is said plainly
		// rather than as "try again".
		return &Error{
			Code:    "PAYLOAD_TOO_LARGE",
			Message: config.EID().Name + " signs PDFs of up to 10 MB",
			Status:  http.StatusRequestEntityTooLarge,
		}
	case errors.Is(err, eidsign.ErrMarksOnSigned):
		return &Error{
			Code:    "MARKS_ON_SIGNED",
			Message: "this document is already signed: only an e-ID signature can be added, not a signature or stamp image",
			Status:  http.StatusConflict,
		}
	case strings.Contains(err.Error(), "PDF_ENCRYPTED"):
		// A password-protected PDF used to fall through to EID_UNAVAILABLE,
		// telling the citizen to retry a file that can never be signed.
		return badRequest("PDF_ENCRYPTED", "this PDF is password-protected; save it without a password and upload it again")
	case strings.Contains(err.Error(), "PDF_PRIOR_SIGNATURE_INVALID"):
		return badRequest("PRIOR_SIGNATURE_INVALID", "an earlier signature in this document is not valid, so it cannot be signed again")
	case errors.Is(err, eidsign.ErrBadMark):
		return badRequest("INVALID_MARK", "a signature or stamp image cannot be placed on the document")
	case errors.Is(err, eidsign.ErrNoSigningCertificate):
		return &Error{
			Code:    "NO_SIGNING_CERTIFICATE",
			Message: "no valid signing certificate on your phone; renew it in the " + config.EID().Name + " app",
			Status:  http.StatusConflict,
		}
	case errors.Is(err, eidsign.ErrNotRepresentative):
		return forbidden("you are not registered as a representative of this organisation")
	case errors.Is(err, eidsign.ErrSessionNotFound):
		return &Error{
			Code:    "SIGN_SESSION_NOT_FOUND",
			Message: "that signature session does not exist",
			Status:  http.StatusNotFound,
		}
	case errors.Is(err, eidsign.ErrRefused):
		return forbidden("the citizen declined the signature on their phone")
	case errors.Is(err, eidsign.ErrNotCompleted):
		return &Error{
			Code:    "SIGN_NOT_COMPLETE",
			Message: "the signature is not finished yet",
			Status:  http.StatusBadRequest,
		}
	}

	msg := strings.ToLower(err.Error())
	switch {
	case strings.Contains(msg, "represent"):
		return forbidden("you are not registered as a representative of this organisation")
	case strings.Contains(msg, "not found") || strings.Contains(msg, "enroll"):
		return &Error{
			Code:    "SIGNER_NOT_ENROLLED",
			Message: "this citizen is not enrolled for signing in " + config.EID().Name,
			Status:  http.StatusBadRequest,
		}
	case strings.Contains(msg, "401") || strings.Contains(msg, "403") || strings.Contains(msg, "unauthor"):
		// An operator problem. "Try again" would send the citizen in circles.
		return &Error{
			Code:    "EID_RP_REJECTED",
			Message: "this deployment is not authorised to sign with " + config.EID().Name + "; contact your administrator",
			Status:  http.StatusServiceUnavailable,
		}
	}
	return upstream("EID_UNAVAILABLE", config.EID().Name+" could not start the signature; please try again")
}

// validateEtsi guards the identifier before it reaches a URL path.
//
// Letters are matched as \p{L}, not [A-Za-z]. A Mongolian registration number
// is Cyrillic — УА00112233 — so the ASCII-only class this started with rejected
// every real one, including the example the signing screen itself offers. The
// guard exists to keep separators and traversal out of a URL path segment, not
// to have an opinion about alphabets.
var etsiPattern = regexp.MustCompile(`^(PNOMN|NTRMN)-[\p{L}\p{N}]{1,32}$`)

func validateEtsi(etsi string) error {
	if !etsiPattern.MatchString(etsi) {
		return badRequest("INVALID_SIGNER", "the signer identifier is not a valid registration or civil ID")
	}
	return nil
}

func normalizeOrgEtsi(raw string) string {
	if strings.TrimSpace(raw) == "" {
		return ""
	}
	return kerneleid.OrgEtsi(raw)
}

// civilIDFromEtsi recovers the bare identifier, which is both what the library
// keys session ownership by and what the signature log has always recorded.
func civilIDFromEtsi(etsi string) string {
	if idx := strings.Index(etsi, "-"); idx >= 0 {
		return etsi[idx+1:]
	}
	return etsi
}
