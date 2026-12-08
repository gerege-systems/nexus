/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package identity is who somebody is, as told by somebody else.
//
// Three rails arrive here — the national e-ID, Google, and whichever provider
// a deployment federates with — and every one of them ends in the same
// two questions: which local account is this, and may an account be made if
// there is none. The answers are auth's; what is here is the protocol in front
// of them and the binding that ties a provider's subject to a person.
//
// The sso identity and the e-ID binding are one package rather than two because
// the seam between them is a flow, not a boundary: a first Google sign-in is
// sent through e-ID before it is allowed to become an account. Splitting them
// would put an import cycle exactly where that flow is.
//
// internal/workspace/ssoclient underneath is the OIDC client itself, and knows
// nothing about this platform's accounts.
package identity

import (
	eidflow "github.com/gerege-systems/nexus/backend/internal/platform/eid/flow"
	"github.com/gerege-systems/nexus/backend/internal/workspace/accounts"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eid"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoclient"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Deps are the rails this deployment has been given. Any of the three clients
// may be nil, which is the state a deployment is in before somebody configures
// one, and each path says so rather than failing.
type Deps struct {
	DB       *pgxpool.Pool
	Sessions *auth.SessionStore
	EID      *eid.EIDService
	// Google is a button on this platform's own sign-in screen; SSO is a
	// provider that replaces it. See google.go for why the two are separate
	// despite sharing every line of protocol.
	//
	// Google is a fixed client for tests. Left nil, it is resolved on every
	// request from the console's credentials (ssoclient.GoogleLogin), so
	// setting them needs no restart.
	Google *ssoclient.Client
	SSO    *ssoclient.Client
	Authn  *auth.Handlers
	// Accounts resolves, opens and links the account an e-ID identity is.
	Accounts *accounts.Accounts
}

// Handlers serve the identity rails.
type Handlers struct {
	db          *pgxpool.Pool
	sessions    *auth.SessionStore
	eidSvc      *eid.EIDService
	googleLogin func() *ssoclient.Client
	ssoClient   *ssoclient.Client
	authn       *auth.Handlers
	accounts    *accounts.Accounts
	// flows ties an e-ID session to the client that started it (eid_flow.go).
	flows eidflow.Store
	// pushLocal and pushShared budget pushes per registration number and
	// client address (push_limit.go); pushShared's limiters are nil without
	// Redis, and a nil one allows.
	pushLocal  *pushLimiter
	pushShared sharedPushLimiter
	// embed are the platforms allowed to open this one and vouch for its
	// user (embed.go): read from their source at each embedded sign-in, parsed
	// again only when it changed.
	embed embedCache
}

// New builds them. It performs no I/O.
func New(deps Deps) *Handlers {
	// A nil pool must stay a nil interface, or the store would call through it.
	var db eidflow.Querier
	if deps.DB != nil {
		db = deps.DB
	}
	googleLogin := ssoclient.GoogleLogin
	if deps.Google != nil {
		fixed := deps.Google
		googleLogin = func() *ssoclient.Client { return fixed }
	}
	return &Handlers{
		db: deps.DB, sessions: deps.Sessions,
		eidSvc:      deps.EID,
		googleLogin: googleLogin, ssoClient: deps.SSO,
		authn:     deps.Authn,
		accounts:  deps.Accounts,
		flows:     eidflow.NewStore(db),
		pushLocal: newPushLimiter(),
	}
}
