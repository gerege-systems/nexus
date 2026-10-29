/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package internal_test

import (
	"errors"
	"go/build"
	"sort"
	"strings"
	"testing"
)

// The layers inside the workspace plane, written the way planes_test.go writes
// the line between planes.
//
// A feature package — internal/workspace/<feature> and everything under it —
// may import:
//
//	internal/platform/…, pkg/…            (the floor every plane stands on)
//	its own subpackages                 (identity → identity/eid)
//	internal/workspace/auth             (the session layer: claims, cookies,
//	                                     middleware; the one sibling everybody
//	                                     may stand on — the inventory's
//	                                     workspace/session, under today's name)
//
// and nothing else in the plane. internal/workspace/app is the plane's
// composition root and the one package allowed to import every feature; only
// pkg/host imports it.
//
// What today's code does beyond that is in workspaceLayerExceptions, each with
// the reason it is there. The list can only shrink: an entry nobody needs any
// more fails the test until it is deleted, so a fixed violation cannot quietly
// come back. Only non-test imports are measured — a test may build a sibling
// to exercise its own package through it.

// workspaceSession is the sibling every feature may import.
const workspaceSession = "auth"

// workspaceRoot is the composition root, which may import everything.
const workspaceRoot = "app"

// workspaceLayerExceptions are the imports between workspace features that
// exist today, keyed by importing feature, then imported package (both relative
// to internal/workspace). Delete a line when the import goes; never add one
// without saying why the port could not be had instead.
var workspaceLayerExceptions = map[string]map[string]string{
	"accounts": {
		"audit": "audit.Record for the legacy eID password sweep; audit is a leaf every feature writes to (B4/H.1: an AuditSink port)",
	},
	"auth": {
		"audit": "audit.Record for sign-in events and audit.MarkImpersonated in Middleware",
		"quota": "CheckUserQuota and the AI QuotaRail delegate to quota, the one owner of soft/hard limits; quota is a leaf (pkg + platform only)",
	},
	"access": {
		"emailverify": "the code check's sentinels (ErrWrongCode, ErrCodeSpent) for the set-password answer",
		"audit":       "audit.Record for role and membership changes",
	},
	"ai": {
		"audit": "audit.Record for assistant calls",
	},
	"appinstall": {
		"access":      "SQLPermissionStore and GrantCache invalidation on install (the hub package; H.1 appstore split)",
		"audit":       "audit.Record for installs",
		"menu":        "menus built from installed apps (H.1: folded in as appstore/menu)",
		"ssoprovider": "LaunchGrant and the launch sentinels in its Launcher port (H.1: an oidc port)",
	},
	"emailverify": {
		"audit": "audit.Record for sends and confirmations",
	},
	"files": {
		"quota": "the organisation's storage limit, checked wherever a file is kept (quota is a leaf)",
	},
	"identity": {
		"accounts":  "ResolveOrProvisionEIDUser and eID linking after a completed sign-in",
		"audit":     "audit.Record for sign-in, binding and linking",
		"ssoclient": "the OIDC relying-party library for Google and the federated provider (a leaf library)",
	},
	"menu": {
		"coreapps": "the Platform app ids the personal and organisation menus open on",
	},
	"profile": {
		"audit":    "audit.Record for profile changes",
		"identity": "*identity.Handlers for the person's list of ways in and the eID link routes",
	},
	"pushtokens": {
		"audit": "audit.Record for a registered push token",
	},
	"reporting": {
		"audit": "audit.Record for report runs and grants",
	},
	"signing": {
		"identity": "identity/eidmongolia, the document-signing RP (not a sign-in rail; it owns registry.eid_sign_state, see its package doc)",
		"quota":    "the signature allowance check",
	},
	"ssoprovider": {
		"audit": "audit.Record for consents, token revocations and client changes",
	},
}

func TestWorkspaceFeaturesImportOnlyTheFloorTheSessionAndThemselves(t *testing.T) {
	pkgs := planePackages(t, "workspace")
	if len(pkgs) == 0 {
		return
	}
	root := modulePrefix + "/internal/workspace/"
	feature := func(importPath string) string {
		rel := strings.TrimPrefix(importPath, root)
		head, _, _ := strings.Cut(rel, "/")
		return head
	}

	used := map[string]map[string]bool{}
	var violations []string
	for _, pkg := range pkgs {
		if !strings.HasPrefix(pkg, root) {
			continue // the plane's root package, if one ever comes back, is planes_test's
		}
		from := feature(pkg)
		for _, imported := range nonTestImports(t, pkg) {
			if !strings.HasPrefix(imported, root) {
				continue
			}
			to := feature(imported)
			switch {
			case to == from, to == workspaceSession && from != workspaceRoot, from == workspaceRoot:
				continue
			case to == workspaceRoot:
				violations = append(violations, short(pkg)+" imports "+short(imported)+
					": the composition root is pkg/host's to import, never a feature's")
				continue
			}
			if _, ok := workspaceLayerExceptions[from][to]; ok {
				if used[from] == nil {
					used[from] = map[string]bool{}
				}
				used[from][to] = true
				continue
			}
			violations = append(violations, short(pkg)+" imports "+short(imported))
		}
	}

	sort.Strings(violations)
	for _, v := range violations {
		t.Errorf("%s.\nA workspace feature stands on platform, pkg/… and workspace/auth; anything else "+
			"it needs from a sibling is a port it declares and workspace/app fills.", v)
	}
	for from, targets := range workspaceLayerExceptions {
		for to := range targets {
			if !used[from][to] {
				t.Errorf("workspaceLayerExceptions[%q][%q] is no longer needed; delete it so the import "+
					"cannot come back unnoticed", from, to)
			}
		}
	}
}

// nonTestImports is a package's own imports, without its tests'.
func nonTestImports(t *testing.T, importPath string) []string {
	t.Helper()
	pkg, err := build.Import(importPath, ".", 0)
	if err != nil {
		var noGo *build.NoGoError
		if errors.As(err, &noGo) {
			return nil
		}
		t.Fatalf("resolve %s: %v", importPath, err)
	}
	return pkg.Imports
}

// The person feature answers for one human across every organisation; every
// other workspace feature answers for one organisation. It was a plane of its
// own until 2026-10-30 and keeps that plane's rules inside workspace: it
// reaches no other feature — not even the session, because what it needs
// from a session is a question (who is this token), and a question is a port
// that the composition root passes in — and no other feature reaches it.
const personFeature = "person"

func TestPersonImportsNoOtherWorkspaceFeature(t *testing.T) {
	root := modulePrefix + "/internal/workspace/"
	var found bool
	for _, pkg := range planePackages(t, "workspace") {
		if !strings.HasPrefix(pkg, root+personFeature) {
			continue
		}
		found = true
		for _, imported := range nonTestImports(t, pkg) {
			if strings.HasPrefix(imported, root) && !strings.HasPrefix(imported, root+personFeature) {
				t.Errorf("%s imports %s.\nThe person feature answers for one human across every "+
					"organisation; a workspace feature answers for one organisation. Importing the "+
					"second into the first is how a query written for somebody acting inside an "+
					"organisation comes to run for somebody who is not in it.", short(pkg), short(imported))
			}
		}
	}
	if !found {
		t.Fatal("internal/workspace/person has no packages")
	}
}

func TestNoWorkspaceFeatureImportsPerson(t *testing.T) {
	root := modulePrefix + "/internal/workspace/"
	for _, pkg := range planePackages(t, "workspace") {
		if strings.HasPrefix(pkg, root+personFeature) {
			continue
		}
		for _, imported := range nonTestImports(t, pkg) {
			if strings.HasPrefix(imported, root+personFeature) {
				t.Errorf("%s imports %s.\nAn organisation's handler reaching for a person-scoped "+
					"read is how a statement written for one person's own workspace comes to run "+
					"inside a request bound to an organisation. If a feature needs to know something "+
					"about a person, it asks the database.", short(pkg), short(imported))
			}
		}
	}
}

func TestConsoleDoesNotImportPerson(t *testing.T) {
	for _, pkg := range planePackages(t, "console") {
		for _, imported := range nonTestImports(t, pkg) {
			if strings.HasPrefix(imported, modulePrefix+"/internal/workspace/"+personFeature) {
				t.Errorf("%s imports %s.\nThe console looking at what a citizen sees is "+
					"impersonation — a reason, a clock and two audit rows — not an import.",
					short(pkg), short(imported))
			}
		}
	}
}
