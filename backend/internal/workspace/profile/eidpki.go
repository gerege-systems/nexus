/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package profile

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	coreeid "github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/eidrp"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/go-chi/chi/v5"
)

// HandleEIDPerson answers GET /profile/eid/{resource}: the caller's own record
// at the eID CA — certificates, devices, activity, children, the organisations
// they represent, or the summary of all of that. Like the rest of this file's
// neighbours it has no id parameter: the session names the person, the CA
// names the person by their linked eID, and nothing in between can be pointed
// elsewhere.
//
// A record passes through as-is; a refusal does not — see writeEIDPersonAnswer.
func (h *Handlers) HandleEIDPerson(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	rp := h.identity.EIDClient()
	if rp == nil {
		httpx.Error(w, http.StatusNotImplemented, "eid_not_configured")
		return
	}
	etsi := h.identity.EIDPersonEtsi(r.Context(), claims.UserID)
	if etsi == "" {
		httpx.Error(w, http.StatusNotFound, "eid_not_linked")
		return
	}
	// The CA only ever sees the filters it defined: flow, limit, offset — and
	// the two numbers as whole numbers within a page's worth, not whatever the
	// query string carried. The CA would refuse a bad value itself, but its
	// refusal comes back as a 4xx about *this platform's* credential (see
	// writeEIDPersonAnswer), which is the wrong thing to show for a typo.
	q := r.URL.Query()
	for k := range q {
		if k != "flow" && k != "limit" && k != "offset" {
			q.Del(k)
		}
	}
	for _, k := range []string{"limit", "offset"} {
		if v := q.Get(k); v != "" {
			n, err := strconv.Atoi(v)
			if err != nil || n < 0 || (k == "limit" && (n == 0 || n > 100)) || n > 1<<30 {
				httpx.Error(w, http.StatusBadRequest, k+" must be a whole number within range")
				return
			}
		}
	}
	body, status, err := rp.PersonPKI(r.Context(), chi.URLParam(r, "resource"), etsi, q.Encode())
	if errors.Is(err, coreeid.ErrUnknownPersonResource) {
		httpx.Error(w, http.StatusNotFound, "no such eID record")
		return
	}
	if err != nil {
		slog.Warn("eid person record unavailable", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusBadGateway, "eid_unreachable")
		return
	}
	writeEIDPersonAnswer(w, body, status, claims.UserID)
}

// writeEIDPersonAnswer relays the CA's answer without relaying the CA.
//
// It used to pass the status and body straight through, and the CA's statuses
// are about this platform's relying-party credential, not the caller's
// session: a CA 401 reached the app as ours, which reads a 401 as "your session
// has ended" and signed the citizen out. So only a record goes through. 404 —
// the CA has no record of the person yet — stays 404, because the screen says
// exactly that. A 403 is this relying party not having been granted PKI_READ,
// which the screen also says, but as a 502 with its own code rather than as a
// 403 of ours. Everything else is the CA failing us: 502, generic. The CA's body
// never goes out on an error — it is written for this platform, not the person —
// and its status is logged, which is what an operator needs.
func writeEIDPersonAnswer(w http.ResponseWriter, body []byte, status int, userID string) {
	switch {
	case status >= 200 && status < 300:
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_, _ = w.Write(body)
		return
	case status == http.StatusNotFound:
		httpx.Error(w, http.StatusNotFound, "eid_not_found")
		return
	}
	slog.Warn("eid person record refused by the CA", "upstream_status", status, "user_id", userID)
	if status == http.StatusForbidden {
		httpx.Error(w, http.StatusBadGateway, "eid_forbidden")
		return
	}
	httpx.Error(w, http.StatusBadGateway, "eid_unreachable")
}
