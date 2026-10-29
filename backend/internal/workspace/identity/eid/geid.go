/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package eid

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/geregecore"
)

// resolveGeID fills in the citizen's Gerege number when the session did not
// carry it.
//
// eID returns `person.geID` on a completed session and internal/kernel/eidrp
// reads it, so this normally does nothing. It is what answers for the two cases
// that remain: an eID that has not been upgraded to send the field, and a
// citizen the Gerege register has not been matched to. In both, the number is
// fetched from the register it comes from: geID *is*
// core.gerege.mn's `users.id`, by the eID platform's own definition, and a
// lookup by registration number returns the same value eID would have handed
// over.
//
// Best effort on purpose. A deployment with no Core token, an unreachable
// register, or a citizen the register does not know all end the same way — no
// geID — and none of them is a reason to fail a sign-in that eID has already
// approved.
func resolveGeID(ctx context.Context, identity *EIDIdentity) {
	if identity == nil || identity.GeID != 0 {
		return
	}
	regNumber := strings.TrimSpace(identity.RegNumber)
	if regNumber == "" {
		return
	}
	client := geregecore.FromEnv()
	if !client.Configured() {
		return
	}
	lookupCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	person, err := client.FindPerson(lookupCtx, regNumber, "")
	if err != nil {
		if !errors.Is(err, geregecore.ErrNotFound) {
			slog.Warn("could not resolve the citizen's Gerege number", "error", err)
		}
		return
	}
	identity.GeID = person.ID
}
