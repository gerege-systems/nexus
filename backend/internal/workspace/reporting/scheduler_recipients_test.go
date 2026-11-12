/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package reporting

import (
	"slices"
	"testing"
)

// members is what the membership query answers: lower-cased account addresses.
func TestKeepMembersKeepsOnlyMemberAddresses(t *testing.T) {
	members := []string{"bat@example.mn", "saraa@example.mn"}
	for _, tc := range []struct {
		name       string
		recipients []string
		want       []string
	}{
		{"members, in the order written", []string{"saraa@example.mn", "bat@example.mn"}, []string{"saraa@example.mn", "bat@example.mn"}},
		{"an outside address is left out", []string{"bat@example.mn", "someone@elsewhere.example"}, []string{"bat@example.mn"}},
		{"case and surrounding space do not matter", []string{"  Bat@Example.MN "}, []string{"Bat@Example.MN"}},
		{"the same address twice is one message", []string{"bat@example.mn", "BAT@example.mn"}, []string{"bat@example.mn"}},
		{"an address that only contains a member's", []string{"bat@example.mn.elsewhere.example", "xbat@example.mn"}, nil},
		{"several addresses in one entry", []string{"bat@example.mn,someone@elsewhere.example"}, nil},
		{"blank entries", []string{"", "   "}, nil},
		{"nobody on the list", nil, nil},
		{"only outsiders", []string{"someone@elsewhere.example"}, nil},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := keepMembers(tc.recipients, members); !slices.Equal(got, tc.want) {
				t.Fatalf("keepMembers(%q) = %q, want %q", tc.recipients, got, tc.want)
			}
		})
	}
	if got := keepMembers([]string{"bat@example.mn"}, nil); got != nil {
		t.Fatalf("with no members at all: %q", got)
	}
}
