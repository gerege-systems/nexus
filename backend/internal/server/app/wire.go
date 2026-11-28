/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package app is the composition root of the workspace plane: the plane that
// acts for one organisation. It is the one package here that imports every
// feature package; pkg/host is the one place it meets the other planes.
//
// Everything here runs on somebody's behalf: a session belongs to a person
// inside an organisation, every query is bounded by the tenant the request
// carries, and the row-level policies underneath refuse anything that is not.
// The other plane — internal/console — acts for the deployment, on behalf of
// all of them at once, and the two do not import each other.
//
// What they share is underneath both: internal/platform holds the pool guard, the
// caches, the settings and flag stores, and the small contracts where one plane
// has to name something the other owns. Where the planes genuinely meet, they
// meet at five tables the platform writes and a tenant reads — see
// db/migrations/ownership_test.go — and at the seam that assembles them, which
// is pkg/host.
package app

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/time/rate"

	"github.com/gerege-systems/nexus/backend/internal/platform/cache"
	"github.com/gerege-systems/nexus/backend/internal/platform/cache/memo"
	appcatalog "github.com/gerege-systems/nexus/backend/internal/platform/catalog"
	"github.com/gerege-systems/nexus/backend/internal/platform/flags"
	"github.com/gerege-systems/nexus/backend/internal/platform/geregecore"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
	"github.com/gerege-systems/nexus/backend/internal/workspace/access"
	"github.com/gerege-systems/nexus/backend/internal/workspace/accounts"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ai"
	"github.com/gerege-systems/nexus/backend/internal/workspace/appinstall"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/emailverify"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eid"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eidmongolia"
	"github.com/gerege-systems/nexus/backend/internal/workspace/integration"
	"github.com/gerege-systems/nexus/backend/internal/workspace/messages"
	"github.com/gerege-systems/nexus/backend/internal/workspace/monitor"
	"github.com/gerege-systems/nexus/backend/internal/workspace/offerings"
	"github.com/gerege-systems/nexus/backend/internal/workspace/partners"
	"github.com/gerege-systems/nexus/backend/internal/workspace/profile"
	"github.com/gerege-systems/nexus/backend/internal/workspace/profiledetail"
	"github.com/gerege-systems/nexus/backend/internal/workspace/pushtokens"
	"github.com/gerege-systems/nexus/backend/internal/workspace/reporting"
	"github.com/gerege-systems/nexus/backend/internal/workspace/signing"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoclient"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoprovider"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

type Service struct {
	// The PDF signing rails, mounted by the platform for a person's own «Гарын үсэг» (/api/v1/esign).
	esignRails *signing.Rails
	db         *pgxpool.Pool
	installer  *appinstall.AppInstaller
	// catalogSource is where the catalogue came from and where a refresh goes.
	// In file mode it is the bundled file and nothing else; with a registry
	// configured it is that registry, its disk cache and the file behind them.
	catalogSource *appcatalog.Provider
	sessions      *auth.SessionStore
	// authn is the sign-in half of this plane: the handlers, the middleware
	// every authenticated route sits behind, and the two checks that run on
	// every request — is this organisation suspended, and is the deployment
	// read-only. It is the bottom of the plane, so everything else may reach
	// for it and it reaches for nothing here.
	authn *auth.Handlers
	// accounts is who an e-ID citizen is here: resolving, opening and linking
	// the account, and legacyPasswords the retirement of the passwords such
	// accounts used to be opened with — the latter is also auth's login guard.
	accounts        *accounts.Accounts
	legacyPasswords *accounts.LegacyPasswords
	loginLimiter    *security.IPRateLimiter
	pollLimiter     *security.IPRateLimiter
	verifyLimiter   *security.IPRateLimiter
	// eidStartLimiter is the QR/App2App start alone, and eidRecordLimiter the
	// citizen's own record at the CA — see auth.EIDStartRatePerMinute.
	eidStartLimiter  *security.IPRateLimiter
	eidQRLimiter     *security.IPRateLimiter
	eidRecordLimiter *security.IPRateLimiter
	// emailVerify is the shared "prove this address" service. It belongs to
	// every app module rather than to the platform's own handlers, so when a
	// module needs it, the accessor to add is one line — it is unexported now
	// only because no module has asked yet, and an exported accessor nobody
	// called read as a dependency the modules already had.
	emailVerify *emailverify.Service
	eidSvc      *eid.EIDService
	ssoProvider *ssoprovider.SSOProvider
	// ssoClient is the other half: the provider this deployment signs its own
	// people in through, when it has one. Nil means it authenticates them
	// itself, which is every deployment that has not set SSO_CLIENT_ISSUER.
	ssoClient *ssoclient.Client
	// googleLogin is a button on this platform's own sign-in screen rather than
	// a replacement for it — see google_login_handlers.go for why the two are
	// separate despite sharing every line of protocol.
	googleLogin *ssoclient.Client
	aiSvc       *ai.Service
	// identity is who somebody is, as told by somebody else: the national e-ID,
	// Google and whichever provider this deployment federates with.
	identity *identity.Handlers
	// appinstall is what an organisation has installed: the store screens, the
	// gate every module's routes sit behind, and the catalogue sync that keeps
	// the three in step.
	appinstall *appinstall.Handlers
	// access is who may do what inside one organisation, and the two links the
	// console hands out when somebody cannot get in at all.
	access *access.Handlers
	// messages is the messenger: a citizen and an organisation, or one
	// organisation's staff (migration 00197).
	messages *messages.Store
	// partners is «Түнш»: consented links between organisations and people (migration 00200).
	partners *partners.Store
	// offerings is who an organisation's services are for (migration 00204).
	offerings *offerings.Store
	// profileDetails is «Мэдээлэл ба хуваалцалт»: coded details, filled once, shared by consent (00205).
	profileDetails *profiledetail.Store
	// profile is what a person and an organisation say about themselves.
	profile *profile.Handlers
	// monitor is a workspace's own live figures, and the users' Grafana's source (deploy/grafana).
	monitor *monitor.Handlers
	// pushTokens is the push token a person's phone registers.
	pushTokens *pushtokens.Handlers
	// integrations is the organisation's connectors: Google Drive, Dropbox,
	// Google Meet and webhooks, with the OAuth grants behind them.
	integrations   *integration.Handler
	integrationMgr *integration.Manager
	permissions    *access.SQLPermissionStore
	appGate        *memo.Cache[bool]
	// settings and featureFlags are the two things the console can change
	// without a deployment. Both are memory with a timer behind them; both are
	// on the invalidation bus so a change is felt on every replica at once.
	settings     *settings.Store
	featureFlags *flags.Store
	// suspended answers "is this organisation closed" without a query per
	// request. Registered on the invalidation bus, so resuming one takes
	// effect everywhere rather than after every replica's own TTL.
	suspended       *memo.Cache[bool]
	bus             *cache.Bus
	sharedLogin     *security.SharedLimiter
	sharedPoll      *security.SharedLimiter
	sharedVerify    *security.SharedLimiter
	sharedEIDStart  *security.SharedLimiter
	sharedEIDQR     *security.SharedLimiter
	sharedEIDRecord *security.SharedLimiter
	backgroundApps  []backgroundModule
	reportScheduler *reporting.Scheduler
	eidMN           *eidmongolia.Service
}

// appGateTTL bounds how long the gate keeps believing an app is installed after
// somebody else's replica has uninstalled it. Installing is rare and deliberate,
// so this is about the replica that did not serve the button press.
const appGateTTL = 30 * time.Second

// appGateCacheName is what the invalidation bus knows the gate cache as.
const appGateCacheName = "appgate"

// ExtraModules registers modules this binary carries beyond the platform's own.
//
// A distribution repository compiles its modules in and needs them constructed
// with the same nexus.Platform the built-in ones get, at the same moment —
// after the pool exists, before any route is mounted. It is a variadic option
// rather than a parameter so every existing caller, and every test, keeps
// compiling.
type ExtraModules func(nexus.Platform)

// Deps are what this plane is given rather than what it builds.
//
// The pool, the invalidation bus and the two stores the console edits are the
// deployment's, not this plane's: the seam builds them once and hands the same
// values to both planes, so a setting the console changes is felt by the
// running platform rather than by a second copy of it.
type Deps struct {
	DB          *pgxpool.Pool
	Bus         *cache.Bus
	Settings    *settings.Store
	Flags       *flags.Store
	CatalogPath string
	Modules     []ExtraModules
}

// New builds the tenant plane. Nothing here requires Redis: the bus may be a
// local-only one.
func New(deps Deps) (*Service, error) {
	db, bus, catalogPath, extra := deps.DB, deps.Bus, deps.CatalogPath, deps.Modules
	// Instantiate compile-time Go modules once. Each constructor registers the
	// module in the global app registry; calling them twice (here and again in
	// registerAppModuleRoutes) built two instances per app.
	eidMN, err := eidmongolia.New(db)
	if err != nil {
		return nil, fmt.Errorf("gerege ID service: %w", err)
	}

	ssoProvider := ssoprovider.NewSSOProvider(db)
	// The store handlers are not built yet, so InstalledApps is published over a
	// holder that is filled below. Reports are listed per request, long after
	// this line.
	installed := new(installedApps)

	// The e-ID client, built before the modules because the signing rails a
	// module is lent are built over it.
	eidSvc := eid.NewEIDService(eid.StorePendingIn(db))
	eidSvc.KeepDecoysIn(db)

	permissions := access.NewSQLPermissionStore(db)

	modulePlatform := appinstall.NewModulePlatform(db)

	emailVerify := emailverify.NewService(db)

	esignRails, reportEngine := publishCapabilities(capabilitySources{
		DB: db, Bus: bus, Platform: modulePlatform, EIDMongolia: eidMN, SSOProvider: ssoProvider,
		EID: eidSvc, EmailVerify: emailVerify, Installed: installed,
	})

	// A distribution's modules register themselves here, beside the platform's
	// own, so appregistry sees one list and the store, the menu and the gate
	// cannot tell the two apart — which is the point of the SDK.
	//
	// After every Provide above and before Bootstrap below, and both halves of
	// that matter. This loop used to run first, which meant a module carried by
	// a distribution was constructed before the platform had published anything
	// — so client-gerege-nexus's e-Government module asked for the state
	// registry, got nothing, logged a warning and served a degraded screen on a
	// deployment that had the rail all along. Nothing failed; the app was
	// simply built too early. Before Bootstrap, because the reports app is
	// constructed last on purpose: a module that registers a report after it
	// would be missing from the first listing.
	for _, register := range extra {
		if register != nil {
			register(modulePlatform)
		}
	}

	// The rails' sweep of abandoned signing ceremonies, on the list of
	// housekeeping StartBackgroundJobs runs.
	background := []backgroundModule{esignRails}
	// The schedule sweep, on the same list. It ran because the reports app
	// happened to start it, which made a screen responsible for a deployment's
	// housekeeping — and meant a deployment that removed the app quietly
	// stopped mailing the schedules it still had. The schedules are this
	// platform's rows and the mail is its rail, so the sweep is its own.
	reportScheduler := reporting.NewScheduler(reportEngine, reporting.NewDeliverer)

	federatedSignIn, err := federatedSignInFromEnv()
	if err != nil {
		return nil, err
	}
	catalogSource, installer, err := loadCatalogue(db, catalogPath)
	if err != nil {
		return nil, err
	}
	googleLogin, err := googleLoginFromEnv()
	if err != nil {
		return nil, err
	}

	s := &Service{
		db:               db,
		installer:        installer,
		esignRails:       esignRails,
		reportScheduler:  reportScheduler,
		catalogSource:    catalogSource,
		sessions:         auth.NewSessionStore(db, auth.DefaultSessionTTL),
		loginLimiter:     auth.NewLoginLimiter(),
		pollLimiter:      auth.NewPollLimiter(),
		eidStartLimiter:  auth.NewEIDStartLimiter(),
		eidQRLimiter:     auth.NewEIDQRLimiter(),
		eidRecordLimiter: auth.NewEIDRecordLimiter(),
		// Every send is a call to somebody else's service on a shared key, so
		// there is a cruder guard in front of the per-tenant allowance the
		// service itself applies: one per second sustained, twenty in a burst.
		verifyLimiter:  security.NewIPRateLimiter(rate.Limit(float64(auth.VerifyRatePerMinute)/60.0), auth.VerifyBurst),
		emailVerify:    emailVerify,
		eidSvc:         eidSvc,
		ssoProvider:    ssoProvider,
		ssoClient:      federatedSignIn,
		googleLogin:    googleLogin,
		aiSvc:          ai.NewService(db),
		permissions:    permissions,
		appGate:        memo.New[bool](appGateTTL),
		suspended:      memo.New[bool](auth.SuspendedTTL),
		settings:       deps.Settings,
		featureFlags:   deps.Flags,
		bus:            bus,
		backgroundApps: background,
		eidMN:          eidMN,
	}

	s.buildPackages(federatedSignIn, googleLogin)

	// And now InstalledApps has something to ask.
	installed.store.Store(s.appinstall)

	s.attachToSSOProvider()
	s.registerCachesAndBudgets()

	return s, nil
}

// buildPackages builds the plane's subpackages over the fields New has set,
// in dependency order.
func (s *Service) buildPackages(federatedSignIn, googleLogin *ssoclient.Client) {
	db, bus, permissions, installer, catalogSource := s.db, s.bus, s.permissions, s.installer, s.catalogSource
	eidSvc := s.eidSvc

	s.legacyPasswords = accounts.NewLegacyPasswords(db)
	s.authn = auth.New(auth.Deps{
		DB: db, Sessions: s.sessions, Suspended: s.suspended, Bus: bus,
		Permissions: permissions,
		// Nil unless this deployment federates: a sign-out then has a second
		// half, at the provider that signed the person in.
		EndSession:      endSessionURL(federatedSignIn),
		LegacyPasswords: s.legacyPasswords,
	})
	// After the sign-in package: an account opens in the workspace it picks.
	s.accounts = accounts.New(db, s.authn)
	// A membership or role an accepted invitation adds applies at once: the
	// organisation's cached grants are dropped everywhere, as access's own
	// role and membership writes do.
	s.accounts.UseGrantInvalidation(func(tenantID string) {
		bus.Invalidate(access.GrantCacheName, access.TenantPrefix(tenantID))
	})

	s.pushTokens = pushtokens.New(db)
	s.integrationMgr = integration.NewManager(db)
	s.integrations = integration.NewHandler(s.integrationMgr, s.sessions)
	// A workspace that connected Token Hub has its assistant answered through it.
	ai.UseTenantAIKey(s.integrationMgr.TokenHubKey)
	// An organisation's webhooks hear what is done in it: every act recorded after the fact (audit.Record),
	// as an event named for the act, posted signed to each active webhook connector.
	mgr := s.integrationMgr
	audit.OnRecord(func(ctx context.Context, e audit.AuditEvent) {
		_ = mgr.DispatchEvent(ctx, e.TenantID, integration.EventPayload{
			EventType: e.Action,
			TenantID:  e.TenantID,
			Timestamp: e.Timestamp,
			Data:      map[string]any{"user_id": e.UserID, "resource": e.Resource, "details": e.Details},
		})
	})
	s.identity = identity.New(identity.Deps{
		DB: db, Sessions: s.sessions, EID: eidSvc,
		Google: googleLogin, SSO: federatedSignIn, Authn: s.authn,
		Accounts: s.accounts,
	})
	// A distribution's own sign-in buttons finish here (pkg/nexus/signin.go).
	nexus.Provide[nexus.FederatedSignIn](s.identity.AsFederatedSignIn())
	// After identity, whose list of ways in the person's screen shows.
	s.profile = profile.New(db, s.sessions, s.identity)
	s.monitor = monitor.New(db, s.ssoProvider, monitor.ConfigFromEnv())
	// An address change mails its code on the relay notifications use.
	// Its letters are HTML (profile/mail.go).
	s.profile.UseMailer(func() profile.Mailer {
		client := geregecore.FromEnv()
		if !client.CanSend() {
			return nil
		}
		return func(ctx context.Context, to, subject, body string) error {
			return client.SendEmail(ctx, geregecore.Email{To: []string{to}, Subject: subject, Body: body, HTML: true})
		}
	})
	s.access = access.New(db, bus, s.authn)
	s.messages = messages.New(db, providedNotifier{}, s.authn)
	s.partners = partners.New(db, providedNotifier{})
	s.offerings = offerings.New(db, providedNotifier{})
	s.profileDetails = profiledetail.New(db, providedNotifier{})
	// The root invites administrators over the same e-ID rail modules sign
	// with, and an approver's account is found or opened as e-ID sign-in does.
	s.access.UseAdminInvites(access.AdminInviteRail{
		Start: func(ctx context.Context, regNumber, text string) (*nexus.SignatureCeremony, error) {
			return eid.AsSigner(eidSvc).StartSignature(ctx, regNumber, text, "")
		},
		Poll: func(ctx context.Context, sessionID string) (string, *eid.EIDIdentity, error) {
			polled, err := eidSvc.Poll(ctx, sessionID)
			if err != nil || polled == nil {
				return "", nil, err
			}
			return polled.State, polled.Identity, nil
		},
		Provision: s.accounts.ProvisionForOperator,
	})
	s.access.UseCodeChecker(func(ctx context.Context, verificationID, code string) error {
		_, err := s.emailVerify.Check(ctx, verificationID, code)
		return err
	})
	s.appinstall = appinstall.New(appinstall.Deps{
		DB: db, Installer: installer, Catalogue: catalogSource,
		Permissions: permissions, Gate: s.appGate, Bus: bus, Authn: s.authn,
	})
}

// attachToSSOProvider hands the authorization server what only the finished
// plane has, and registers the clients it cannot start without.
func (s *Service) attachToSSOProvider() {
	ssoProvider := s.ssoProvider

	// The authorization endpoint has to know who is signing in, which is the
	// platform session rather than anything OAuth owns.
	ssoProvider.AttachSessions(s.sessions)

	// And how to end one, for a relying party that sends somebody here to sign
	// out. Without this the logout endpoint could only clear the cookie in
	// front of it and would leave the session it names alive.
	ssoProvider.AttachSessionEnder(s.sessions)

	// And whether the organisation they are signing in for has installed the
	// app behind the client. For an external app that is the only gate there
	// is: nothing of it runs here for appGateMiddleware to stand in front of.
	ssoProvider.AttachInstallGate(s.appinstall.NewExternalAppGate())

	// And the other direction: the store opens mini apps with a token only
	// the provider can sign.
	s.appinstall.AttachLauncher(ssoProvider)
	s.appinstall.AttachPackageTokens(ssoProvider)

	// Clients live in Postgres now, so the built-in one is registered once
	// rather than rebuilt into a map on every boot. A cold database must not
	// stop the process from starting: /ready reports that separately.
	ssoCtx, cancelSSO := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelSSO()
	ssoProvider.EnsureDefaultClient(ssoCtx)
	// The id_token signing key is sealed at rest (00116); rows written before
	// that are sealed here, once, rather than in a migration that would need
	// the key.
	ssoProvider.SealLegacySigningKeys(ssoCtx)
}

// registerCachesAndBudgets puts the plane's caches on the invalidation bus and
// builds the deployment-wide rate budgets.
func (s *Service) registerCachesAndBudgets() {
	// The bus has to know the caches before a message can arrive for one, and a
	// message can arrive as soon as the subscriber connects.
	s.bus.Register(access.GrantCacheName, access.GrantCache())
	s.bus.Register(appGateCacheName, s.appGate)
	s.bus.Register(auth.SuspendedCacheName, s.suspended)
	// Said once at startup and again on the console's home screen, because a
	// contradiction between two pieces of configuration is exactly the thing
	// nobody notices until it matters.
	auth.WarnAboutConflictingConfiguration()

	// Deployment-wide budgets for the endpoints where a per-replica one is not
	// a budget at all. Each is nil without Redis, and a nil one allows.
	client := s.bus.Client()
	s.sharedLogin = security.NewSharedLimiter(client, "login", auth.LoginRatePerMinute, time.Minute)
	s.sharedPoll = security.NewSharedLimiter(client, "poll", auth.PollRatePerMinute, time.Minute)
	s.sharedVerify = security.NewSharedLimiter(client, "verify", auth.VerifyRatePerMinute, time.Minute)
	s.sharedEIDStart = security.NewSharedLimiter(client, "eid-start", auth.EIDStartRatePerMinute, time.Minute)
	s.sharedEIDQR = security.NewSharedLimiter(client, "eid-qr", auth.EIDQRRatePerMinute, time.Minute)
	s.sharedEIDRecord = security.NewSharedLimiter(client, "eid-record", auth.EIDRecordRatePerMinute, time.Minute)
	// e-ID pushes per registration number, across replicas (identity/push_limit.go).
	s.identity.UseSharedPushLimiter(client)
}

// CatalogStatus is when the app catalogue was last fetched, whether it worked,
// and why not. The console shows it; this plane holds it.
func (s *Service) CatalogStatus() (time.Time, bool, string) { return s.appinstall.CatalogStatus() }

// Catalog is the deployment's app catalogue, lent to the console through pkg/host.
func (s *Service) Catalog() *appcatalog.Provider { return s.catalogSource }

// SyncCatalog refreshes the catalogue from the registry, for an operator who
// has pressed the button rather than for the hourly timer.
func (s *Service) SyncCatalog(ctx context.Context) (bool, error) {
	return s.appinstall.SyncCatalog(ctx)
}

// ForgetSuspension drops one organisation's cached lifecycle state, here and
// on every replica, after the console has changed it.
func (s *Service) ForgetSuspension(tenantID string) { s.authn.ForgetSuspension(tenantID) }

// OrganisationApps is what an organisation could have here, for the console's
// list of the apps one is allowed.
func (s *Service) OrganisationApps(locale string) []appinstall.OrganisationApp {
	return s.appinstall.OrganisationApps(locale)
}

// ForgetTenant drops everything this plane caches about one organisation that
// the console can change — its lifecycle state and its apps' gate (the apps it
// is allowed) — here and on every replica.
func (s *Service) ForgetTenant(tenantID string) {
	s.authn.ForgetSuspension(tenantID)
	s.appinstall.ForgetGate(tenantID)
}

// ForgetGates drops every organisation's cached app gate, here and on every
// replica: the console changed who an app is open to.
func (s *Service) ForgetGates() { s.appinstall.ForgetGates() }

// CoreAppsChanged installs the console's core apps now, rather than at the next sweep.
func (s *Service) CoreAppsChanged() { s.appinstall.CoreAppsChanged() }

// ConfigurationWarnings are this deployment's own complaints about how it is
// configured, which the console shows on its home screen: the access mode's,
// and the apps apps.isolation = enforce would hold back.
func (s *Service) ConfigurationWarnings() []string {
	return append(auth.ConfigurationWarnings(), s.installer.IsolationWarnings()...)
}

// Mail is the rail the console borrows to invite an organisation's first
// administrator. Exposed rather than rebuilt there: one rail, one set of
// records, one place a send is rate limited.
func (s *Service) Mail() *emailverify.Service { return s.emailVerify }

// EID is the plane's e-ID client, lent to the console through pkg/host.
func (s *Service) EID() *eid.EIDService { return s.eidSvc }

// Representations is e-ID's list of organisations a citizen may act for, lent
// to the person plane through pkg/host.
func (s *Service) Representations(ctx context.Context, personEtsi string) ([]eidmongolia.Representation, error) {
	return s.eidMN.Representations(ctx, personEtsi)
}

// PreRegisterEIDPerson files a person by register number for the console
// (accounts.Accounts.PreRegisterEIDPerson), lent through pkg/host.
func (s *Service) PreRegisterEIDPerson(ctx context.Context, regNumber, name, email string) (string, bool, error) {
	return s.accounts.PreRegisterEIDPerson(ctx, regNumber, name, email)
}

// ProvisionEIDPersonForOperator makes a console operator's own e-ID a platform
// person (accounts.Accounts.ProvisionForOperator), lent to the console through
// pkg/host.
func (s *Service) ProvisionEIDPersonForOperator(ctx context.Context, identity *eid.EIDIdentity) (string, error) {
	return s.accounts.ProvisionForOperator(ctx, identity)
}

// InstallAppForTenant installs a catalogue app without a request behind it.
//
// It exists for the demo seeder, which needs the same dependency resolution and
// compiled-module check the store endpoint performs — writing app_installations
// rows directly would let a demo tenant claim an app whose Go module is not in
// the binary, and the shell would then render a menu leading nowhere.
func (s *Service) InstallAppForTenant(ctx context.Context, tenantID, appSlug, userID string) error {
	return s.installer.InstallApp(ctx, tenantID, appSlug, userID)
}

// EnsureSandboxApps installs the distribution's sandbox apps
// (Options.DefaultSandboxApps) that a person's sandbox has never had, lent to
// the person plane through pkg/host. On the platform path: the person's own
// session stands in their home, not in the sandbox it just opened.
func (s *Service) EnsureSandboxApps(ctx context.Context, tenantID, userID string) error {
	return s.installer.EnsureSandboxApps(nexus.WithoutWorkspace(ctx), tenantID, userID)
}

// Handlers

// SetDefaultApps records which apps every organisation gets without asking.
//
// The distribution's decision, arriving through platform.Options.DefaultApps.
// Call it before NewServer: the catalogue check reads the list while the server
// is built, and the sweep in appinstaller reads it afterwards on a timer.
//
// Cloned rather than kept. The caller's slice is usually a literal and never
// touched again, but a header shared with something that appends later would be
// read by that timer with no synchronisation at all, and the list decides what
// gets installed into every tenant.
//
// Process-global and meant for a distribution's main() before New: every
// installer in the process reads the same list, and a later call changes what
// the next organisation receives. Tests that set it restore the previous list
// in t.Cleanup.
func SetDefaultApps(appIDs []string) { appinstall.DefaultApps = slices.Clone(appIDs) }

// SetDefaultPersonApps is SetDefaultApps for a person's own store, from
// platform.Options.DefaultPersonApps.
func SetDefaultPersonApps(appIDs []string) { appinstall.DefaultPersonApps = slices.Clone(appIDs) }

// SetDefaultSandboxApps is SetDefaultApps for every person's sandbox
// organisation, from platform.Options.DefaultSandboxApps.
func SetDefaultSandboxApps(appIDs []string) { appinstall.DefaultSandboxApps = slices.Clone(appIDs) }

// SetCoreApps is SetDefaultApps for the platform's core apps, every
// workspace's and nobody's to remove, from platform.Options.CoreApps.
func SetCoreApps(appIDs []string) { appinstall.CoreApps = slices.Clone(appIDs) }

// endSessionURL is the federated half of signing out, as a callback the
// sign-in package can hold without naming the client.
//
// Nil when this deployment authenticates its own people, which is what
// auth.Handlers checks: there is no provider to return anybody to.
func endSessionURL(client *ssoclient.Client) auth.EndSessionURLFunc {
	if client == nil || !client.Config().Enabled() {
		return nil
	}
	return func(w http.ResponseWriter, r *http.Request) string {
		url := client.EndSessionURL(r.Context(), ssoclient.IDTokenFromRequest(r))
		ssoclient.ClearIDTokenCookie(w)
		return url
	}
}

// providedNotifier is the bell server.go provides once the person plane
// exists, which is after this plane is built; it is looked up per message.
type providedNotifier struct{}

func (providedNotifier) Notify(ctx context.Context, n nexus.Notification) error {
	return nexus.Notify(ctx, n)
}
