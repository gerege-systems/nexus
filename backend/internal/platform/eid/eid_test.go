/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package eid

import (
	"strings"
	"testing"
)

func TestPersonEtsi(t *testing.T) {
	cases := map[string]string{
		"":              "",
		"   ":           "",
		"УБ99010112":    "PNOMN-УБ99010112",
		"  УБ99010112 ": "PNOMN-УБ99010112",
		"PNOMN-УБ1":     "PNOMN-УБ1",
		// An identifier that already carries the prefix is normalised, not
		// prefixed a second time — lower case is how a form sometimes sends it.
		"pnomn-ab12": "PNOMN-AB12",
	}
	for in, want := range cases {
		if got := PersonEtsi(in); got != want {
			t.Errorf("PersonEtsi(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestOrgEtsi(t *testing.T) {
	cases := map[string]string{
		"":              "",
		"1234567":       "NTRMN-1234567",
		" 1234567 ":     "NTRMN-1234567",
		"NTRMN-1234567": "NTRMN-1234567",
		"ntrmn-1234567": "NTRMN-1234567",
	}
	for in, want := range cases {
		if got := OrgEtsi(in); got != want {
			t.Errorf("OrgEtsi(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestAuditRefHoldsNoIdentifier(t *testing.T) {
	ref := AuditRef("УБ99010112")
	if len(ref) != 16 || strings.Contains(ref, "99010112") {
		t.Fatalf("AuditRef = %q, want sixteen hex characters and no identifier", ref)
	}
	// The same person, however the identifier arrived.
	for _, same := range []string{"  УБ99010112 ", "PNOMN-УБ99010112", "pnomn-УБ99010112"} {
		if got := AuditRef(same); got != ref {
			t.Errorf("AuditRef(%q) = %q, want %q", same, got, ref)
		}
	}
	if AuditRef("УБ99010113") == ref {
		t.Error("two identifiers share one reference")
	}
	if AuditRef("  ") != "" {
		t.Error("an empty identifier has a reference")
	}
}
