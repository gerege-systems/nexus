/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package monitor

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

// A dashboard that names a series this server does not answer — or one of
// another reach — is silently not a card. The dashboards in the repository
// (deploy/grafana, written by boards.mjs) must never be that.
func TestEveryDashboardNamesSeriesOfItsOwnReach(t *testing.T) {
	files, _ := filepath.Glob("../../../../deploy/grafana/dashboards/*.json")
	if len(files) < 2 {
		t.Fatalf("no dashboards found: %v", files)
	}
	cards := 0
	for _, file := range files {
		raw, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		var d struct {
			UID, Title, Description string
			Tags                    []string
		}
		if err := json.Unmarshal(raw, &d); err != nil {
			t.Fatalf("%s: %v", file, err)
		}
		b := boardOf(d.UID, d.Title, d.Tags)
		if len(b.Stats) == 0 {
			continue // the home page
		}
		cards++
		if len(b.Scopes) == 0 || d.Description == "" || b.Order == 99 {
			t.Errorf("%s: a card needs a scope, a question and an order", file)
		}
		for _, name := range b.Stats {
			def, ok := series[name]
			if !ok {
				t.Errorf("%s names %q, which is no series", file, name)
			} else if !slices.Contains(b.Scopes, def.scope) {
				t.Errorf("%s shows %q, which is %s's, to %v", file, name, def.scope, b.Scopes)
			}
		}
	}
	if cards == 0 {
		t.Fatal("no dashboard is a card")
	}
}

func TestTheOrganisationsReachIsItsAdministratorsAlone(t *testing.T) {
	for _, c := range []struct {
		who  who
		want []string
	}{
		{who{}, []string{}},
		{who{tenant: "t"}, []string{"me"}},
		{who{tenant: "t", org: true}, []string{"me"}},
		{who{tenant: "t", admin: true}, []string{"me"}}, // one's own home is not an organisation
		{who{tenant: "t", org: true, admin: true}, []string{"me", "org"}},
	} {
		if got := c.who.scopes(); !slices.Equal(got, c.want) {
			t.Errorf("%+v: %v, want %v", c.who, got, c.want)
		}
	}
}
