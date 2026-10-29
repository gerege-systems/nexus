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

func TestOnlyAnAdministratorWhoseRightHoldsMayFound(t *testing.T) {
	now := time.Now()
	past, future := now.Add(-time.Hour), now.Add(time.Hour)
	for _, c := range []struct {
		name string
		rep  Representation
		want bool
	}{
		{"admin, open-ended", Representation{RightType: "ADMIN"}, true},
		{"admin, lower case", Representation{RightType: "admin"}, true},
		{"manager", Representation{RightType: "MANAGER"}, false},
		{"admin, expired", Representation{RightType: "ADMIN", ValidTo: &past}, false},
		{"admin, not yet", Representation{RightType: "ADMIN", ValidFrom: &future}, false},
		{"admin, in its window", Representation{RightType: "ADMIN", ValidFrom: &past, ValidTo: &future}, true},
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
