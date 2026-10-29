/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package emailverify

import (
	"net/http"

	"github.com/go-chi/chi/v5"
)

// Routes are the send and the check, inside the authenticated group.
//
// Asking the verification service to write to an address spends a
// credential the whole platform shares, so it is a signed-in act.
// App modules do not come through here — they hold the service and
// call it in process. limit is the verification budget, built by the
// composition root beside the others.
func (s *Service) Routes(r chi.Router, limit func(http.Handler) http.Handler) {
	r.With(limit).Post("/verify/send", s.HandleVerifySend)
	r.With(limit).Post("/verify/check", s.HandleVerifyCheck)

	// Who has been written to is no longer answered here. The service
	// is the platform's — one credential, one provider — so the ledger
	// is the console's screen now, across every organisation at once:
	// internal/operator/verifications.
}
