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
// the plane (see inPlane), so an import of internal/person itself is caught too.
//
// One rule, and it does not count planes:
//
//	a plane must not import another plane
//	internal/platform must import none of them ; all may import it, and pkg/…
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
//	workspace  gerege_nexus_tenant    one organisation's rows
//	operator   gerege_nexus_operator  every organisation, named columns only
//	person     gerege_nexus_tenant    one person's own workspace
//
// person shares the workspace role, and that is not an oversight in the
// sentence above — it is what migration 00085 bought. A citizen acts inside a
// workspace of their own, so the existing policy already limits them to their
// own rows and no fourth role was needed. What makes it a separate tree is the
// subject it answers for: a human being rather than an organisation. The rule
// this file enforces is about imports, not about roles, and it holds either
// way.
//
// A rule written after the code is an argument, a rule written before it is a
// fact. planePackages reports a missing tree rather than failing on it, so a
// plane can be named here before its directory exists.
var planes = []string{"workspace", "console", "person"}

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
// Four left, and all four are the composition root doing its job rather than
// work waiting to be done: service.go builds the plane, and the three tests
// build the whole of it because what they assert is the assembly — which
// capabilities a built plane publishes, that an extra module is constructed,
// and that a module's routes are behind the gate. A handler would not belong
// here, and this is what says so.
var plannedWorkspacePackages = map[string]string{
	"capabilities_test.go":  "workspace (asserts what building the plane publishes)",
	"extra_modules_test.go": "workspace (asserts a distribution's module is constructed)",
	"gate_e2e_test.go":      "workspace (asserts a module's routes are behind the gate, through the assembled router)",
	"route_chain_test.go":   "workspace (asserts the middleware in front of every route, through the assembled router)",
}

// The root's test builds the whole operator route composition, so it belongs
// beside service.go rather than in one screen's subpackage.
var plannedConsolePackages = map[string]string{
	"service_test.go": "console (asserts the versioned route and its guarded compatibility address)",
}

// The person plane's root package and what each of its files is.
var plannedPersonPackages = map[string]string{
	// The tree is a few screens deep and stays flat for now; splitting it into
	// subpackages would be naming things before there is anything to tell
	// apart. The run after a new file appears is the moment to decide which
	// subpackage it opens.
	"person.go":                "person (the store and its one statement)",
	"join.go":                  "person (asking an organisation to let you in)",
	"join_db_test.go":          "person (the four rules of request_to_join, which are database rules)",
	"directory.go":             "person (who provides a service, read from registry)",
	"directory_db_test.go":     "person (what the directory must never show)",
	"handlers.go":              "person (its routes; moves the day there is a second screen)",
	"person_db_test.go":        "person (the four rules of publish_person_item, which are database rules)",
	"ask_refusal_test.go":      "person (which request_to_join refusals reach the client, and in what words)",
	"ask_refusal_db_test.go":   "person (the same refusals, raised by the real function)",
	"notify.go":                "person (nexus.Notifier, the bell's reads and the mail sweep)",
	"notify_handlers.go":       "person (the bell's routes)",
	"notify_db_test.go":        "person (registry.notify's rules: one key one mail, own rows only, site links)",
	"found.go":                 "person (a representative opens their own organisation)",
	"found_test.go":            "person (who eID lets found, and how a register matches)",
	"found_db_test.go":         "person (registry.found_organisation through the store, with eID faked)",
	"leave.go":                 "person (a founder deletes their organisation, a person their account)",
	"leave_db_test.go":         "person (deleting and restoring through the store)",
	"sandbox.go":               "person (a person opens their one sandbox organisation)",
	"sandbox_db_test.go":       "person (registry.found_sandbox through the store and its routes)",
	"rpapplication.go":         "person (a developer's own eID CA RP applications and their routes)",
	"rpapplication_test.go":    "person (what an RP application must carry)",
	"rpapplication_db_test.go": "person (registry.rp_applications from the person's side)",
}

// The floor. These own no table and answer to no plane, which is what
// makes them safe for every plane to import.
var plannedPlatformPackages = map[string]string{}

// service.go, which did not move whole.
//
// server.go was the seam: it built both planes, mounted both route tables and
// owned the router. It is three places now — internal/workspace/app,
// internal/console/service.go and pkg/host/server.go — and the last of
// those is where the two planes become one process. The route tests and the
// golden route table went with it, because the surface they describe is the
// assembled one.
var plannedSplitOrRemoved = map[string]string{
	"service.go": "already three places: internal/workspace/app, internal/console and pkg/host, which is the only one that names both planes",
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

// The person plane crosses organisations; a workspace package is inside one.
//
// This is the import that would be easiest to justify and worst to have. The
// person plane needs a session resolved, and workspace/auth already resolves
// sessions — so the import writes itself. What arrives with it is every query
// in that package, each one written for somebody acting inside an organisation,
// now reachable from a request that belongs to somebody who is in none of them.
//
// What the person plane actually needs is an answer to one question — who is
// this token — and a question is a port. It declares the interface; pkg/host,
// the only place allowed to name more than one plane, passes the implementation
// in.
func TestPersonDoesNotImportAnotherPlane(t *testing.T) {
	assertNoImportsAcross(t, "person", "workspace",
		"The person plane answers for one human across every organisation; a workspace "+
			"package answers for one organisation. Importing the second into the first is "+
			"how a query written for somebody acting inside an organisation comes to run "+
			"for somebody who is not in it. What this plane needs from a session is a "+
			"question — who is this token — and a question is a port, not an import.")
	assertNoImportsAcross(t, "person", "console",
		"A citizen's screen has no business holding the console's statements. The operator "+
			"plane reads every organisation on a reason and an audit row; the person plane "+
			"reads its own rows on neither, because it needs neither. An import here would "+
			"put the first set of queries one typo away from the second.")
}

// And the other direction, which rots more quietly.
func TestNoPlaneImportsPerson(t *testing.T) {
	assertNoImportsAcross(t, "workspace", "person",
		"An organisation's handler reaching for a person-scoped read is how a statement "+
			"written for one person's own workspace comes to run inside a request bound to "+
			"an organisation. The planes are the boundary; an import that crosses them "+
			"makes the boundary decorative. If the workspace plane needs to know something "+
			"about a person, it asks the database, the same way the console plane does.")
	assertNoImportsAcross(t, "console", "person",
		"The console looking at what a citizen sees is impersonation — a reason, a clock "+
			"and two audit rows — not an import.")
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
		plannedPersonPackages, plannedPlatformPackages, plannedSplitOrRemoved,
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
