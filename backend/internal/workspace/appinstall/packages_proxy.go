/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The proxy in front of a package app. See docs/PACKAGES.md.
 */

package appinstall

import (
	"context"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// PackageTokens signs the token a forwarded request carries. The SSO provider
// is the one implementation.
type PackageTokens interface {
	MintPackageToken(ctx context.Context, claims auth.UserClaims, appID string) (string, error)
}

// AttachPackageTokens wires the SSO provider in once both exist.
func (h *Handlers) AttachPackageTokens(t PackageTokens) { h.packageTokens = t }

// HandlePackage forwards /api/v1/apps/<slug>/{api,ui}/… to the package's
// container, for a signed-in person who has the app installed — their
// organisation's installation or their own.
//
// What crosses: the path under the slug, the method, the body and the
// headers, less the session. The person's cookies stay here; an API request
// carries instead a token signed for this app alone. Anything else under the
// slug is not the package's to serve and is a 404.
func (h *Handlers) HandlePackage(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	claims, err := auth.UserFromContext(ctx)
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	slug := chi.URLParam(r, "slug")
	rest := chi.URLParam(r, "*")
	api := strings.HasPrefix(rest, "api/")
	if !security.IsValidSlug(slug) || (!api && !strings.HasPrefix(rest, "ui/")) {
		httpx.Error(w, http.StatusNotFound, "not found")
		return
	}
	app, ok := h.installer.GetAppBySlug(slug)
	if !ok || !app.Manifest.IsPackage() {
		httpx.Error(w, http.StatusNotFound, "app not found")
		return
	}
	allowed, err := h.NewExternalAppGate().allowApp(ctx, claims.WorkspaceID, claims.UserID, app)
	if err != nil {
		slog.Error("packages: could not check an installation", "app_id", app.ID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not open the app")
		return
	}
	if !allowed {
		httpx.Error(w, http.StatusNotFound, "app not found")
		return
	}

	token := ""
	if api {
		if h.packageTokens == nil {
			httpx.Error(w, http.StatusServiceUnavailable, "sign-in for this app is not available")
			return
		}
		if token, err = h.packageTokens.MintPackageToken(ctx, claims, app.ID); err != nil {
			slog.Error("packages: could not sign a request", "app_id", app.ID, "error", err)
			httpx.Error(w, http.StatusForbidden, "this application cannot be opened")
			return
		}
	}

	h.forward(w, r, app.ID, "/"+rest, token)
}

// HandlePackagePublic forwards /api/v1/apps/<slug>/public/… to the package
// without a session and without a token: whatever the package serves to
// anybody, a verification page. A route of its own that wants a caller
// refuses there for want of a token, as a gated route does on the platform.
func (h *Handlers) HandlePackagePublic(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	app, ok := h.installer.GetAppBySlug(slug)
	if !security.IsValidSlug(slug) || !ok || !app.Manifest.IsPackage() {
		httpx.Error(w, http.StatusNotFound, "app not found")
		return
	}
	h.forward(w, r, app.ID, "/public/"+chi.URLParam(r, "*"), "")
}

// forward sends r to where the package runs, at path, without the session's
// cookies and with token (if any) as its only credential.
func (h *Handlers) forward(w http.ResponseWriter, r *http.Request, appID, path, token string) {
	ctx := r.Context()
	// ponytail: one read per request; cache on the bus with the gate if it shows.
	var endpoint string
	// Where a package runs is the deployment's, read on the platform path
	// after the caller has been let through.
	err := h.db.QueryRow(dbguard.OnPlatformPath(ctx),
		`SELECT endpoint FROM operator.packages WHERE app_id = $1 AND status = 'RUNNING' AND endpoint <> ''`,
		appID).Scan(&endpoint)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusServiceUnavailable, "the app is starting")
		return
	}
	if err != nil {
		slog.Error("packages: could not read where a package runs", "app_id", appID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not open the app")
		return
	}
	target, err := url.Parse(endpoint)
	if err != nil {
		// Not the error itself: url.Parse quotes the whole endpoint in it, and
		// an endpoint may carry a credential. The row is found by app_id.
		slog.ErrorContext(ctx, "packages: where a package runs is not a URL", "app_id", appID)
		httpx.Error(w, http.StatusInternalServerError, "could not open the app")
		return
	}

	// ponytail: 64 MB per request; a package that takes larger uploads says so in its manifest then.
	r.Body = http.MaxBytesReader(w, r.Body, 64<<20)
	proxy := &httputil.ReverseProxy{
		Transport: packageTransport,
		Rewrite: func(pr *httputil.ProxyRequest) {
			pr.SetURL(target)
			pr.Out.URL.Path, pr.Out.URL.RawPath = path, ""
			pr.Out.Header.Del("Cookie")
			pr.Out.Header.Del("Authorization")
			if token != "" {
				pr.Out.Header.Set("Authorization", "Bearer "+token)
			}
			pr.SetXForwarded()
			// Who is asking, as this platform decided it (trusted proxies
			// only); what a package rate-limits on. The client's own copy
			// is never passed through.
			pr.Out.Header.Set("X-Real-IP", security.ClientIP(pr.In))
		},
		// The package answers on this origin, so it may not set this origin's
		// cookies: one named like the session would replace the person's.
		ModifyResponse: func(res *http.Response) error {
			res.Header.Del("Set-Cookie")
			res.Header.Del("Clear-Site-Data")
			return nil
		},
		ErrorHandler: func(w http.ResponseWriter, _ *http.Request, err error) {
			slog.Warn("packages: the container did not answer", "app_id", appID, "error", err)
			httpx.Error(w, http.StatusBadGateway, "the app did not answer")
		},
	}
	proxy.ServeHTTP(w, r)
}

// packageTransport bounds a package that stops answering: it cannot hold the
// platform's connections open indefinitely.
//
// No keep-alive: a package's server that ends a body-less reply with a stray
// chunk terminator leaves "0" on the connection, and the next request on it
// failed as a malformed response — the app «could not load» at random.
// ponytail: a connection per request on the local Docker network; pool them
// again if a package's request rate makes the dials show.
var packageTransport = &http.Transport{
	Proxy:                 nil,
	DialContext:           (&net.Dialer{Timeout: 5 * time.Second}).DialContext,
	ResponseHeaderTimeout: 60 * time.Second,
	DisableKeepAlives:     true,
}
