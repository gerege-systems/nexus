/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ssoprovider

import (
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/security"
	"golang.org/x/time/rate"
)

// Budgets for the provider's back-channel endpoints, per caller address.
//
// /oauth2/token, /oauth2/introspect and /oauth2/revoke each check a client
// secret against the database and are reachable by anyone, so without a limit
// they are a free way to make this deployment hash and query as fast as a
// caller can send. They are not the sign-in budget, though (five a minute):
// their caller is a relying party's server, one address speaking for every
// person who signs in to it, and introspection in particular runs on every API
// call a resource server receives — access tokens here are opaque. So the
// numbers are sized for one busy integration, and introspection gets its own,
// larger bucket so a resource server's traffic cannot starve its own code
// exchanges.
const (
	TokenEndpointRatePerMinute = 600
	TokenEndpointBurst         = 60

	IntrospectionRatePerMinute = 6000
	IntrospectionBurst         = 300
)

// NewTokenEndpointLimiter is the per-process budget for /oauth2/token and
// /oauth2/revoke.
func NewTokenEndpointLimiter() *security.IPRateLimiter {
	return security.NewIPRateLimiter(rate.Limit(float64(TokenEndpointRatePerMinute)/60.0), TokenEndpointBurst)
}

// NewIntrospectionLimiter is the per-process budget for /oauth2/introspect.
func NewIntrospectionLimiter() *security.IPRateLimiter {
	return security.NewIPRateLimiter(rate.Limit(float64(IntrospectionRatePerMinute)/60.0), IntrospectionBurst)
}
