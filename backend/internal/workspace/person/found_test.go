/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"testing"
	"time"
)

func TestOnlyTheRegisteredCEOWhoseAdminRightHoldsMayFound(t *testing.T) {
	now := time.Now()
	past, future := now.Add(-time.Hour), now.Add(time.Hour)
	ceo := func(rightType string) Representation {
		return Representation{Role: "ceo", Source: "REGISTRY", RightType: rightType}
	}
	window := func(r Representation, from, to *time.Time) Representation {
		r.ValidFrom, r.ValidTo = from, to
		return r
	}
	for _, c := range []struct {
		name string
		rep  Representation
		want bool
	}{
		{"ceo, registry, admin, open-ended", ceo("ADMIN"), true},
		{"ceo, any case and spaces", Representation{Role: " CEO ", Source: "registry", RightType: "admin"}, true},
		{"ceo, manager right", ceo("MANAGER"), false},
		{"manual row that says ceo", Representation{Role: "ceo", Source: "MANUAL", RightType: "ADMIN"}, false},
		{"no source", Representation{Role: "ceo", RightType: "ADMIN"}, false},
		{"another registry role", Representation{Role: "accountant", Source: "REGISTRY", RightType: "ADMIN"}, false},
		{"ceo, expired", window(ceo("ADMIN"), nil, &past), false},
		{"ceo, not yet", window(ceo("ADMIN"), &future, nil), false},
		{"ceo, in its window", window(ceo("ADMIN"), &past, &future), true},
	} {
		if got := canFound(c.rep, now); got != c.want {
			t.Errorf("%s: canFound = %v, want %v", c.name, got, c.want)
		}
	}
}

func TestARegisterMatchesWithOrWithoutItsEtsiPrefix(t *testing.T) {
	if !sameRegister("1234567", "NTRMN-1234567") || !sameRegister("NTRMN-1234567", " 1234567 ") {
		t.Error("the ETSI form and the bare register should match")
	}
	if sameRegister("1234567", "7654321") || sameRegister("", "") {
		t.Error("different or empty registers matched")
	}
}
