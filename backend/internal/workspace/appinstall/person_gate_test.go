/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The gate in front of a person-surface module's own routes.
 */

package appinstall

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

func TestPersonGate(t *testing.T) {
	const appID = "io.example.person"
	installed := func(_ context.Context, userID, id string) (bool, error) {
		if userID == "u-broken" {
			return true, errors.New("database down")
		}
		return userID == "u-1" && id == appID, nil
	}
	var reached bool
	var sawPerson, sawWorkspace bool
	var sawClaims nexus.UserClaims
	gate := personGate(appID, installed, http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		reached = true
		sawPerson = nexus.IsPersonScoped(r.Context())
		_, err := nexus.WorkspaceID(r.Context())
		sawWorkspace = err == nil
		sawClaims, _ = nexus.UserFromContext(r.Context())
	}))
	// What the session middleware leaves for somebody acting in an organisation.
	as := func(method string, claims nexus.UserClaims) *httptest.ResponseRecorder {
		ctx := context.Background()
		if claims.UserID != "" {
			ctx = nexus.WithAllowedWorkspaces(nexus.WithWorkspaceID(nexus.WithUser(ctx, claims), claims.WorkspaceID), claims.AllowedWorkspaceIDs)
		}
		reached = false
		w := httptest.NewRecorder()
		gate.ServeHTTP(w, httptest.NewRequest(method, "/", nil).WithContext(ctx))
		return w
	}
	member := nexus.UserClaims{UserID: "u-1", WorkspaceID: "tenant-1", AllowedWorkspaceIDs: []string{"tenant-1", "tenant-2"}, IsAdmin: true}

	if w := as(http.MethodPost, member); w.Code != http.StatusOK || !reached {
		t.Fatalf("installed: %d, reached %v", w.Code, reached)
	}
	if !sawPerson || sawWorkspace || sawClaims.WorkspaceID != "" || sawClaims.AllowedWorkspaceIDs != nil || sawClaims.IsAdmin {
		t.Fatalf("person %v workspace %v claims %+v; want the person alone, no organisation", sawPerson, sawWorkspace, sawClaims)
	}
	if w := as(http.MethodGet, nexus.UserClaims{}); w.Code != http.StatusUnauthorized || reached {
		t.Fatalf("no session: %d, want 401", w.Code)
	}
	if w := as(http.MethodGet, nexus.UserClaims{UserID: "u-2"}); w.Code != http.StatusForbidden || reached {
		t.Fatalf("not installed: %d, want 403", w.Code)
	}
	if w := as(http.MethodGet, nexus.UserClaims{UserID: "u-broken"}); w.Code != http.StatusForbidden || reached {
		t.Fatalf("installation unknown: %d, want 403", w.Code)
	}
	// An operator acting as the person may look, not act for them.
	operator := nexus.UserClaims{UserID: "u-1", Impersonated: true}
	if w := as(http.MethodGet, operator); w.Code != http.StatusOK {
		t.Fatalf("impersonated read: %d", w.Code)
	}
	if w := as(http.MethodPost, operator); w.Code != http.StatusForbidden || reached {
		t.Fatalf("impersonated write: %d, want 403", w.Code)
	}
}
