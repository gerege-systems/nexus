package internal_test

import (
	"errors"
	"go/build"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
)

// The line between the two planes, written before the code moves across it.
//
// The property was written first and the tree afterwards, because a move is
// cheap and a rule is not.
// While the packages are still where they are, the rule below costs one file;
// once internal/workspace and internal/console both exist and the compiler is
// happy with whatever imports they happen to have, the same rule costs an
// argument about which of the imports were meant.
//
// So this test is green today and green the day the tree appears. What changes
// is what it is measuring: nothing yet, then the boundary, without anybody
// having to remember to switch it on. A plane's root package counts as part of
// the plane (see inPlane), so an import of internal/console itself is caught too.
//
// One rule, and it does not count planes:
//
//	a plane must not import another plane
//	internal/platform must import none of them; all may import it, and pkg/…
//
// The second is what keeps platform a floor rather than one more plane. A platform
// package that imports a plane has picked a side, and everything under it
// inherits the choice — which is how internal/console came to mean "the rest
// of the code" in the first place.
//
// Naming the rule this way rather than as a pair of directed statements is what
// made the third plane cost thirty lines instead of an argument: see `planes`.

const modulePrefix = "github.com/gerege-systems/nexus/backend"

// The planes. Each answers for a different subject, and each runs as its own
// PostgreSQL role — which is the layer that actually decides what a query may
// read, and therefore the layer that decides what is a plane:
//
//	workspace  gerege_nexus_tenant    one organisation's rows, and one person's own
//	console    gerege_nexus_operator  every organisation, named columns only
//
// The person feature (internal/workspace/person) shares the workspace role —
// migration 00085: a citizen acts inside a workspace of their own. It was a
// plane of its own until 2026-10-30; the rules that kept it apart now live in
// workspace_layers_test.go.
//
// A rule written after the code is an argument, a rule written before it is a
// fact. planePackages reports a missing tree rather than failing on it, so a
// plane can be named here before its directory exists.
var planes = []string{"workspace", "console"}

// crossPlaneExceptions are the imports across the planes that are meant.
//
// There are none, and there should not be one. Where the planes genuinely have
// to meet, the meeting is a contract rather than an import: five tables the
// platform writes and a tenant reads (ownership_test.go), and a small interface
// in platform where a token minted by one plane is verified by the other
// (§2.5). Both of those are things a reviewer can look at.
//
// The map stays for the same reason internal/apps has one: the next argument
// of that kind should have to be written down, and adding an entry here should
// feel like making a decision rather than fixing a test.
var crossPlaneExceptions = map[string]map[string]string{}

// Where each file still sitting in a plane's root package is going.
//
// It is a map and not prose because a file added to a plane's root lands in no
// list, and TestEveryRootFileHasAPlannedHome says so on the run after it
// appears. The values are destinations; the plane is the first segment.
//
// None left: the composition root and the tests that assert the assembly
// went to internal/server/app.
var plannedWorkspacePackages = map[string]string{}

// The root's test builds the whole operator route composition, so it belongs
// beside service.go rather than in one screen's subpackage.
var plannedConsolePackages = map[string]string{
	"service_test.go": "console (asserts the versioned route and its guarded compatibility address)",
}

// The floor. These own no table and answer to no plane, which is what
// makes them safe for every plane to import.
var plannedPlatformPackages = map[string]string{}

// service.go, which did not move whole.
//
// server.go was the seam: it built both planes, mounted both route tables and
// owned the router. It is three places now — internal/server/app,
// internal/console/service.go and internal/server/server.go — and the last of
// those is where the two planes become one process. The route tests and the
// golden route table went with it, because the surface they describe is the
// assembled one.
var plannedSplitOrRemoved = map[string]string{
	"service.go": "already three places: internal/server/app, internal/console and internal/server, which is the only one that names both planes",
}

func TestWorkspaceDoesNotImportConsole(t *testing.T) {
	assertNoImportsAcross(t, "workspace", "console",
		"A workspace plane that imports the console plane's packages cannot be reasoned about "+
			"separately, deployed separately or reviewed separately, which is the whole "+
			"of what the split buys. Where the planes must meet, they meet through the "+
			"five boundary tables or a contract in platform — see ownership_test.go.")
}

func TestConsoleDoesNotImportWorkspace(t *testing.T) {
	assertNoImportsAcross(t, "console", "workspace",
		"This is the direction that rots quietly: the console needs one thing a tenant "+
			"handler already does, imports it, and now the operator's code runs a query "+
			"written for somebody acting inside one organisation. If the console plane needs "+
			"the answer, it asks the database for it.")
}

// The platform is a floor, not one more plane.
//
// A platform package that imports a plane quietly belongs to it, and everything
// built on it would inherit the choice.
func TestPlatformImportsNeitherPlane(t *testing.T) {
	pkgs := planePackages(t, "platform")
	if len(pkgs) == 0 {
		return
	}
	for _, pkg := range pkgs {
		for _, imported := range directImports(t, pkg) {
			for _, plane := range planes {
				if !inPlane(imported, plane) {
					continue
				}
				t.Errorf("%s imports %s.\n"+
					"platform is what every plane stands on; a platform package that imports one "+
					"of them has picked a side, and every package built on it inherits the "+
					"choice without being asked. If the plane needs this, it belongs in the "+
					"plane; if both do, what they share is smaller than this import.",
					short(pkg), short(imported))
			}
		}
	}
}

// Every file in a plane's root package has somewhere to go.
//
// A file added to a plane's root is a file nobody decided about, and the
// failure names it on the first run after it appears.
func TestEveryRootFileHasAPlannedHome(t *testing.T) {
	var entries []os.DirEntry
	for _, plane := range planes {
		found, err := os.ReadDir(plane)
		if errors.Is(err, os.ErrNotExist) {
			// A plane named in the rule before its directory exists. Reporting
			// it beats failing on it: the alternative is that adding a name to
			// `planes` breaks a test about files, which teaches the next person
			// to add the name last — after the code, when the rule is an
			// argument again.
			t.Logf("internal/%s does not exist yet; nothing to place", plane)
			continue
		}
		if err != nil {
			t.Fatalf("read internal/%s: %v", plane, err)
		}
		entries = append(entries, found...)
	}

	planned := map[string]string{}
	for _, list := range []map[string]string{
		plannedWorkspacePackages, plannedConsolePackages,
		plannedPlatformPackages, plannedSplitOrRemoved,
	} {
		for name, home := range list {
			if other, dup := planned[name]; dup {
				t.Errorf("%s is planned twice: %q and %q", name, other, home)
			}
			planned[name] = home
		}
	}

	var unplanned, gone []string
	present := map[string]bool{}
	for _, entry := range entries {
		name := entry.Name()
		if name == "testdata" {
			continue
		}
		if entry.IsDir() || !strings.HasSuffix(name, ".go") {
			continue // a subpackage is where a file is going, not a thing to place
		}
		present[name] = true
		if _, ok := planned[name]; !ok {
			unplanned = append(unplanned, name)
		}
	}
	for name := range planned {
		if !present[name] {
			gone = append(gone, name)
		}
	}

	sort.Strings(unplanned)
	if len(unplanned) > 0 {
		t.Errorf(`a plane's root package holds %d file(s) with no planned home:

	%s

A plane's root package composes its subpackages; it is not where a handler
lives. Say which subpackage this one belongs in — or add it to
plannedSplitOrRemoved, if the honest answer is that it does not go anywhere
whole.`, len(unplanned), strings.Join(unplanned, "\n\t"))
	}

	// The other direction is the progress bar: a name that has already moved
	// is a name to strike off, and a list that keeps naming things which are
	// not there stops being a work order.
	sort.Strings(gone)
	if len(gone) > 0 {
		t.Logf("already in a subpackage: %s", strings.Join(gone, ", "))
	}
}

// assertNoImportsAcross is both directions of the first two rules.
func assertNoImportsAcross(t *testing.T, from, to, why string) {
	t.Helper()
	pkgs := planePackages(t, from)
	if len(pkgs) == 0 || len(planePackages(t, to)) == 0 {
		return
	}
	for _, pkg := range pkgs {
		for _, imported := range directImports(t, pkg) {
			if !inPlane(imported, to) {
				continue
			}
			fromPkg, toPkg := short(pkg), short(imported)
			if reason, allowed := crossPlaneExceptions[fromPkg][toPkg]; allowed {
				t.Logf("%s imports %s — %s", fromPkg, toPkg, reason)
				continue
			}
			t.Errorf("%s imports %s.\n%s", fromPkg, toPkg, why)
		}
	}
}

// planePackages walks internal/<plane> and every package under it.
//
// The tree does not exist yet, and that is a state to report rather than to
// skip: a skipped test reads as "not applicable here" long after it has become
// applicable, and this one becomes applicable on a day nobody will think to
// come back and check.
func planePackages(t *testing.T, plane string) []string {
	t.Helper()
	root := filepath.Join(plane)
	if _, err := os.Stat(root); err != nil {
		t.Logf("internal/%s does not exist yet; this rule starts measuring the day it is created", plane)
		return nil
	}
	var pkgs []string
	err := filepath.WalkDir(root, func(path string, entry os.DirEntry, err error) error {
		if err != nil {
			return err //nolint:wrapcheck // walk errors are reported as they are
		}
		if !entry.IsDir() || strings.Contains(filepath.ToSlash(path), "/testdata") || !holdsGoFiles(path) {
			return nil
		}
		rel, err := filepath.Rel(root, path)
		if err != nil {
			return err //nolint:wrapcheck
		}
		importPath := modulePrefix + "/internal/" + plane
		if rel != "." {
			importPath += "/" + filepath.ToSlash(rel)
		}
		pkgs = append(pkgs, importPath)
		return nil
	})
	if err != nil {
		t.Fatalf("walk internal/%s: %v", plane, err)
	}
	return pkgs
}

// directImports is what a package imports itself, not what it reaches
// transitively: the error should name the package that made the decision, and
// a transitive walk names every package above it.
//
// Test files are included. A test that reaches across the boundary is the same
// coupling; the code compiles without it and the move still breaks on it.
func directImports(t *testing.T, importPath string) []string {
	t.Helper()
	pkg, err := build.Import(importPath, ".", 0)
	if err != nil {
		var noGo *build.NoGoError
		if errors.As(err, &noGo) {
			return nil
		}
		t.Fatalf("resolve %s: %v", importPath, err)
	}
	return append(append([]string{}, pkg.Imports...), append(pkg.TestImports, pkg.XTestImports...)...)
}

// holdsGoFiles reports whether a directory is a package at all. A directory
// that has been emptied by the move — or one that only ever held others — is
// not something to resolve an import path for.
func holdsGoFiles(dir string) bool {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return false
	}
	for _, entry := range entries {
		if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".go") {
			return true
		}
	}
	return false
}

// inPlane reports whether importPath is the plane's root package or any package
// under it. Matching only "internal/<plane>/" missed the root package itself.
func inPlane(importPath, plane string) bool {
	root := modulePrefix + "/internal/" + plane
	return importPath == root || strings.HasPrefix(importPath, root+"/")
}

func short(importPath string) string { return strings.TrimPrefix(importPath, modulePrefix+"/") }

// The floor has one name, and each plane one. internal/kernel was renamed
// internal/platform and internal/console internal/console; a package left
// behind under an old name would answer to no rule above.
func TestThePlatformFloorExists(t *testing.T) {
	if pkgs := planePackages(t, "platform"); len(pkgs) == 0 {
		t.Fatal("internal/platform is the floor every plane stands on; it has no packages")
	}
	if _, err := os.Stat("kernel"); err == nil {
		t.Fatal("internal/kernel still exists; its packages belong under internal/platform")
	}
	if _, err := os.Stat("operator"); err == nil {
		t.Fatal("internal/console still exists; the console plane is internal/console")
	}
}

// Only the composition root names more than one plane.
//
// Assembling the workspace and the console into one process is one job, and
// it has one home: internal/server (and the binaries under cmd/, which call
// it). Anywhere else, a package importing both planes has become a second
// composition root that no rule here watches.
func TestOnlyTheServerNamesMoreThanOnePlane(t *testing.T) {
	var pkgs []string
	for _, top := range []string{"internal", "pkg", "cmd"} {
		err := filepath.WalkDir(filepath.Join("..", top), func(path string, entry os.DirEntry, err error) error {
			if err != nil || !entry.IsDir() {
				return err
			}
			if entry.Name() == "testdata" {
				return filepath.SkipDir
			}
			if goFiles, _ := filepath.Glob(filepath.Join(path, "*.go")); len(goFiles) == 0 {
				return nil
			}
			rel, err := filepath.Rel("..", path)
			if err != nil {
				return err
			}
			pkgs = append(pkgs, modulePrefix+"/"+filepath.ToSlash(rel))
			return nil
		})
		if err != nil {
			t.Fatalf("walk %s: %v", top, err)
		}
	}
	for _, pkg := range pkgs {
		rel := short(pkg)
		if strings.HasPrefix(rel, "internal/server") || strings.HasPrefix(rel, "cmd/") {
			continue
		}
		named := map[string]bool{}
		for _, imported := range nonTestImports(t, pkg) {
			for _, plane := range planes {
				if inPlane(imported, plane) {
					named[plane] = true
				}
			}
		}
		if len(named) > 1 {
			t.Errorf("%s imports both planes; assembling them is internal/server's job", rel)
		}
	}
}

// What the platform floor still takes from the public SDK, and why.
//
// The floor sits under the SDK: pkg/nexus is what a distribution builds on,
// and a platform package that imports it has the platform depending on its
// own public contract. Adapters and module wiring live in internal/server.
// What is left reads the request context keys and the wire shape pkg/nexus
// defines. An entry may be removed; adding one is a decision a reviewer sees.
var platformSDKImports = map[string]string{
	"platform/config":    "nexus.EIDTransport / EIDClientCertFiles in the e-ID config, and the mock rail's request locale",
	"platform/dbguard":   "the request's workspace and user from nexus context keys, to set the session role",
	"platform/flags":     "flags are read per workspace (nexus.WorkspaceID) and swept by a nexus.JobRunner",
	"platform/httpx":     "httpx answers through nexus.JSON / nexus.Error, the one wire shape",
	"platform/telemetry": "log and error fields carry nexus.WorkspaceID",
	"platform/security":  "nexus.PageServer and catalog.IsValidSlug in the page middleware",
	"platform/catalog":   "fetches and verifies pkg/catalog manifests: the model is the SDK's, the transport is ours",
}

func TestThePlatformFloorImportsTheSDKOnlyWhereListed(t *testing.T) {
	sdk := func(imported string) bool {
		return imported == modulePrefix+"/pkg/nexus" || imported == modulePrefix+"/pkg/catalog"
	}
	listed := func(pkg string) string {
		rel := strings.TrimPrefix(short(pkg), "internal/")
		for key := range platformSDKImports {
			if rel == key || strings.HasPrefix(rel, key+"/") {
				return key
			}
		}
		return ""
	}
	stillImports := map[string]bool{}
	for _, pkg := range planePackages(t, "platform") {
		for _, imported := range nonTestImports(t, pkg) {
			if !sdk(imported) {
				continue
			}
			if key := listed(pkg); key != "" {
				stillImports[key] = true
				continue
			}
			t.Errorf("%s imports %s.\nThe platform floor sits under the SDK. If this is wiring, it "+
				"belongs in internal/server; if it truly reads what pkg/nexus defines, list it in "+
				"platformSDKImports with the reason.", short(pkg), short(imported))
		}
	}
	for key := range platformSDKImports {
		if !stillImports[key] {
			t.Errorf("platformSDKImports lists %s, which no longer imports the SDK; delete the entry", key)
		}
	}
}
