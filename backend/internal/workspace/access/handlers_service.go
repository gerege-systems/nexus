/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Who may do what inside one organisation, and how somebody gets back in.
 *
 * The store beside this answers the question on every request; these are the
 * screens that change the answer — roles, the permissions on them, who holds
 * them — and the two links the console hands out when somebody cannot sign in
 * at all.
 */

package access

import (
	"context"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/cache"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/time/rate"
)

// Handlers serve the access-control screens and the recovery links.
type Handlers struct {
	db *pgxpool.Pool
	// bus drops one organisation's cached grants everywhere at once. A role
	// edited on one replica is a role every replica must stop believing in.
	bus *cache.Bus
	// authn issues the session a redeemed link ends in, and answers whether the
	// organisation behind it is still open. It also answers whether the
	// organisation has room for one more member, which is what accepting a
	// request to join spends.
	authn *auth.Handlers
	// checkCode confirms a mailed code (emailverify.Service.Check); nil until
	// the composition root hands it over (UseCodeChecker).
	checkCode func(ctx context.Context, verificationID, code string) error
	// refusalFloor is the least time a refused code redemption takes
	// (redeemRefusalFloor); a field so a test does not have to wait it out.
	refusalFloor time.Duration
	// invites is the e-ID rail the root invites administrators with
	// (root_admins.go); nil until UseAdminInvites.
	invites *AdminInviteRail
	// inviteLimit is each organisation's budget of member invitations
	// (invitations.go), keyed by the organisation rather than an address.
	inviteLimit *security.IPRateLimiter
}

// UseCodeChecker hands the handlers the verification rail's code check.
func (h *Handlers) UseCodeChecker(check func(ctx context.Context, verificationID, code string) error) {
	h.checkCode = check
}

// New builds them. It performs no I/O.
func New(db *pgxpool.Pool, bus *cache.Bus, authn *auth.Handlers) *Handlers {
	return &Handlers{
		db: db, bus: bus, authn: authn, refusalFloor: redeemRefusalFloor,
		inviteLimit: security.NewIPRateLimiter(rate.Every(inviteWindow/inviteBurst), inviteBurst),
	}
}

// forgetGrants drops one organisation's cached permissions everywhere.
func (h *Handlers) forgetGrants(tenantID string) {
	h.bus.Invalidate(GrantCacheName, TenantPrefix(tenantID))
}
