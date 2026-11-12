/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package internal_test

import (
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
)

// Background work starts in one place.
//
// internal/platform/async is where a goroutine gets the two things a bare `go`
// does not have: a recover, so a panic in background work is a log line rather
// than the end of the process, and a place in the count that shutdown waits on
// before the pool is closed underneath it. The rule was a convention until four
// goroutines were found outside it — the first stamp of a signing ceremony
// among them, running a PDF library over a citizen's upload — so it is a test
// now: a `go` statement in non-test code anywhere in this module, other than in
// that package, fails here.
//
// Test files are left alone: a test that panics should fail loudly, and its
// goroutines end with it.

// asyncPackage is the one directory that may start a goroutine itself.
const asyncPackage = "internal/platform/async"

// bareGoroutines are the `go` statements that are meant, as "file: function"
// from the module root, each with why async.Go does not fit.
//
// An entry here should feel like a decision. One that no longer matches a `go`
// statement fails the test too, so the list cannot outlive its reasons.
var bareGoroutines = map[string]string{
	"internal/platform/eid/sign/pdf.go: boundedPDFWork": "the recover is its own and is the point: the panic has to reach the " +
		"waiting caller as that request's error, which async's log-and-drop cannot do; and it is abandoned on a timeout " +
		"by design, so shutdown must not wait on it (its callers are the ones tracked)",
}

func TestGoroutinesStartThroughAsync(t *testing.T) {
	root := ".." // the module root: this test runs in backend/internal
	found := map[string]token.Position{}
	fset := token.NewFileSet()
	err := filepath.WalkDir(root, func(path string, entry os.DirEntry, err error) error {
		if err != nil {
			return err //nolint:wrapcheck // walk errors are reported as they are
		}
		rel, err := filepath.Rel(root, path)
		if err != nil {
			return err //nolint:wrapcheck
		}
		rel = filepath.ToSlash(rel)
		if entry.IsDir() {
			if entry.Name() == "testdata" || rel == asyncPackage {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(rel, ".go") || strings.HasSuffix(rel, "_test.go") {
			return nil
		}
		file, err := parser.ParseFile(fset, path, nil, parser.SkipObjectResolution)
		if err != nil {
			return err //nolint:wrapcheck
		}
		for _, decl := range file.Decls {
			// A function literal in a package-level var has no function to be named after.
			name := "(package level)"
			if fn, ok := decl.(*ast.FuncDecl); ok {
				name = fn.Name.Name
			}
			ast.Inspect(decl, func(node ast.Node) bool {
				if stmt, ok := node.(*ast.GoStmt); ok {
					found[rel+": "+name] = fset.Position(stmt.Pos())
				}
				return true
			})
		}
		return nil
	})
	if err != nil {
		t.Fatalf("walk the module: %v", err)
	}

	keys := make([]string, 0, len(found))
	for key := range found {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	for _, key := range keys {
		if reason, meant := bareGoroutines[key]; meant {
			t.Logf("%s starts a goroutine itself — %s", key, reason)
			continue
		}
		t.Errorf("%s starts a goroutine with a bare `go` (line %d).\nStart it with async.Go — or async.Daemon for a "+
			"sweep with no context that lives as long as the process — so that a panic in it is logged instead of "+
			"ending the process and shutdown waits for it. If neither fits, say why in bareGoroutines.",
			key, found[key].Line)
	}
	for key := range bareGoroutines {
		if _, still := found[key]; !still {
			t.Errorf("bareGoroutines lists %q, which no longer starts a goroutine; delete the entry", key)
		}
	}
}
