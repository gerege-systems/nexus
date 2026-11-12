/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package app

import (
	"context"
	"errors"
	"sync/atomic"

	"github.com/gerege-systems/nexus/backend/internal/platform/cache"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/hsm"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/workspace/appinstall"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/directory"
	"github.com/gerege-systems/nexus/backend/internal/workspace/emailverify"
	"github.com/gerege-systems/nexus/backend/internal/workspace/files"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eid"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eidmongolia"
	"github.com/gerege-systems/nexus/backend/internal/workspace/profile"
	"github.com/gerege-systems/nexus/backend/internal/workspace/reporting"
	"github.com/gerege-systems/nexus/backend/internal/workspace/signing"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoprovider"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// capabilitySources are the values New has built by the time the platform
// publishes what it lends its modules.
type capabilitySources struct {
	DB          *pgxpool.Pool
	Bus         *cache.Bus
	Platform    nexus.Platform
	EIDMongolia *eidmongolia.Service
	SSOProvider *ssoprovider.SSOProvider
	EID         *eid.EIDService
	// EmailVerify is the plane's own rail, built before the modules so that
	// the one service — and its quota — is the portal's and theirs alike.
	EmailVerify *emailverify.Service
	// Installed answers nexus.InstalledApps. It is published here, before any
	// module exists, and filled by New once the store handlers do.
	Installed *installedApps
}

// installedApps is the store's answer to "which apps has this tenant
// installed", published before the store exists. New fills store after the
// modules are built; until then the answer is an error, which is what the SDK
// promises a module that asks during construction.
//
// Atomic because it is published to every module before New fills it: a module
// goroutine reading it while New writes it would otherwise be a data race.
type installedApps struct {
	store atomic.Pointer[appinstall.Handlers]
}

func (a *installedApps) answer(ctx context.Context, tenantID string) (map[string]bool, error) {
	store := a.store.Load()
	if store == nil {
		return nil, errors.New("the platform is still starting; ask which apps a tenant has after it has")
	}
	return store.InstalledAppSet(ctx, tenantID)
}

// publishCapabilities is every nexus.Provide the platform makes, in the order
// it makes them. It runs before any module is constructed; src.Installed is
// filled by New once the plane exists, which is what InstalledApps waits for.
//
// It returns the two values New still needs afterwards: the signing rails, whose
// sweep joins the background list, and the report engine the schedule sweep runs.
func publishCapabilities(src capabilitySources) (*signing.Rails, *reporting.Engine) {
	db, bus, modulePlatform, eidMN, ssoProvider := src.DB, src.Bus, src.Platform, src.EIDMongolia, src.SSOProvider
	eidSvc := src.EID

	// What the platform lends its modules. Published rather than passed, so
	// that lending one more is a line here instead of a change to a signature
	// every distribution would have to chase — see pkg/nexus/capability.go.
	// All of it before Bootstrap, which asks the registry for each in turn.
	nexus.Provide(eidMN)
	nexus.Provide(ssoProvider)
	// The audit trail, as a contract rather than as this repository's types:
	// a module that reached for it through its own SQL over audit_events could
	// not be compiled anywhere else.
	nexus.Provide[nexus.AuditReader](audit.AsReader(db))
	// The authorization server, for whichever app administers it. That app was
	// internal/apps/sso_clients until 2026-08-25 and reached straight into
	// ssoprovider for twenty exported names; it is the App Store's now, and
	// this line is the whole of what it has instead.
	nexus.Provide[nexus.SSOClientRegistry](ssoprovider.AsClientRegistry(ssoProvider))
	// The identity rails a module signs with, and the two platform services a
	// module cannot build for itself: a rate limiter whose budget is shared
	// across the deployment, and the signature counter, whose registry stays
	// here so that no module can declare a metric with a tenant label.
	nexus.Provide[nexus.EIDSigner](eid.AsSigner(eidSvc))
	// Who e-ID proved a person to be, for a person app's own routes.
	nexus.Provide[nexus.PersonIdentities](appinstall.PersonIdentities(db))
	nexus.Provide[nexus.RateLimiter](asRateLimiter(bus.Client()))
	// The address that limiter counts by, for a module's IP allowlist and its
	// audit: the trusted-proxy rule is this deployment's, not each module's.
	nexus.Provide[nexus.ClientAddresses](asClientAddresses())
	// The step-up a module puts in front of a dangerous act (nexus.FreshSignIn,
	// RequireFreshSignIn): the session middleware puts the token in the
	// context, and this answers from the session row. Only the pool is read,
	// so a store of its own here is the same answer as the plane's.
	nexus.Provide[nexus.FreshSignInChecker](auth.AsFreshSignInChecker(auth.NewSessionStore(db, auth.DefaultSessionTTL)))
	// The monthly allowance the control plane sold, as middleware a module can
	// ask for by name. The assistant is the one metered kind today and it is an
	// app now, so without this the app would be enforcing a number nobody sold
	// — or nothing at all.
	nexus.Provide[nexus.Quota](auth.NewQuotaRail(db))
	nexus.Provide[nexus.SignatureCounter](asSignatureCounter())
	// The report engine, as six methods rather than as fifteen package
	// functions. See pkg/nexus/reportengine.go for why the three-step ones are
	// one call.
	reportEngine := reporting.NewEngine(db)
	nexus.Provide[nexus.ReportEngine](reporting.AsEngine(reportEngine))
	// The two records a reports screen shows and this platform keeps: a
	// schedule is mailed by the sweep below with nobody present, and a grant is
	// what lets one organisation's report read another's rows. Both were
	// written by the app with its own SQL, which is what kept it here.
	nexus.Provide[nexus.ReportSchedules](reporting.AsSchedules(db))
	nexus.Provide[nexus.ReportGrants](reporting.AsGrants(db))
	// Who belongs to an organisation. The platform's most careful tables, and
	// the ones a module was reading with its own SQL until migration 00076 and
	// pkg/nexus/directory.go between them made that unnecessary.
	nexus.Provide[nexus.Directory](directory.New(db))
	// Whether one person is a current member, past People's cap.
	nexus.Provide[nexus.MemberCheck](directory.NewMemberCheck(db))
	// Which organisation a workspace belongs to and which belong to it, once
	// both sides have agreed (migration 00208). The link sits on each
	// organisation's own profile row, which another organisation's session
	// cannot read — see internal/workspace/profile/organisation_group.go.
	nexus.Provide[nexus.OrganisationGroup](profile.AsOrganisationGroup(db))
	// Whether an organisation is a person's sandbox (registry.tenants.sandbox,
	// migration 00164): the fact a module's "test only" rule is written
	// against. On the platform path because the flag is the platform's and
	// says nothing about anybody's rows; an unknown id is not a sandbox.
	nexus.Provide[nexus.SandboxWorkspaces](func(ctx context.Context, workspaceID string) (bool, error) {
		var sandbox bool
		err := db.QueryRow(nexus.WithoutWorkspace(ctx),
			`SELECT sandbox FROM registry.tenants WHERE id = $1::uuid`, workspaceID).Scan(&sandbox)
		if errors.Is(err, pgx.ErrNoRows) {
			return false, nil
		}
		return sandbox, err
	})
	// Where a module keeps a file it has to be able to show again: a
	// certificate, a permit, a photograph. Append-only, per organisation — see
	// pkg/nexus/files.go.
	nexus.Provide[nexus.FileStore](files.New(db))
	// Proving an email address: the rail invitations and the portal's /verify
	// use, lent rather than rebuilt — a module asking whether a merchant's
	// support address is really theirs had nowhere to send the code. The same
	// service the plane keeps, so a workspace's allowance is one allowance.
	nexus.Provide[nexus.EmailVerifier](emailverify.AsEmailVerifier(src.EmailVerify))
	// What this deployment is wired to. Read per call rather than captured as a
	// snapshot, and assembled here because this is the only place both
	// clients are in scope. The shape is staterail's, not the app's: the
	// platform may not import an app to name a type it builds.
	nexus.Provide[nexus.StateRails](func() []nexus.StateRail {
		return []nexus.StateRail{
			{ID: "eid", Name: config.EID().Name, Mode: eidSvc.Mode(), Endpoint: eidSvc.Endpoint()},
		}
	})
	// The signing rail, as the SDK publishes it: a document that carries a file
	// is signed over that file's digest through this. Provided even when the
	// installation has no e-ID registration — it answers Enabled() false, which
	// is the state a module is meant to ask about rather than a nil it has to
	// guard.
	nexus.Provide[nexus.Signer](signing.Rail(eidMN))
	// And in an organisation's name: the same ceremony, with the membership,
	// the module's permission and e-ID's list of representations checked first.
	nexus.Provide[nexus.OrganisationSigner](signing.OrganisationRail(modulePlatform, eidMN))
	// The deployment's one cipher for credentials at rest, published because a
	// module that stores somebody else's OAuth token has to encrypt it and must
	// not decide how. The connectors were the first caller and were in this
	// repository; they are an app in another one now, and the key is still the
	// deployment's — see pkg/nexus/secrets.go.
	nexus.Provide[nexus.SecretSealer](security.Sealer{})
	// The PDF signing rails, built before any module.
	//
	// They are what nexus.SigningRails names, and a module that signs a PDF
	// asks for that in its constructor — so the rails have to exist before any
	// module does, distribution's or this repository's. Their housekeeping is
	// appended to the runtime below, where this value is still in scope.
	esignRails := signing.New(modulePlatform, hsm.NewEsignService(), eidMN)
	// Published rather than handed to documents. The rail is the platform's —
	// there is exactly one signing path — and where its routes appear
	// is the app's; a parameter made the app unable to be built anywhere else.
	//
	// One key, and the exported one. Publishing the concrete *signing.Rails
	// beside it bought nothing: the only reader was the module bootstrap, thirty
	// lines down the same function, and it keyed a background loop on a type
	// from internal/ that no distribution can name or replace — so a Provide
	// deleted by accident became a nil *Rails that boots clean and panics into
	// a recovered goroutine five minutes later.
	nexus.Provide[nexus.SigningRails](esignRails)
	// A method value on a holder New fills later, so the named type is what
	// carries it: an unnamed func would key the registry on a shape every other
	// callback of the same signature shares.
	//
	// The nil check inside answer is not decoration. Distribution modules are
	// constructed below, while the holder is still empty, and this capability is
	// the one they can now resolve before it means anything — an error is the
	// answer the SDK promises for that, not a panic inside New.
	nexus.Provide[nexus.InstalledApps](src.Installed.answer)
	return esignRails, reportEngine
}
