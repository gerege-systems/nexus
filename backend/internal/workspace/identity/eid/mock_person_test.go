/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package eid

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	coreeid "github.com/gerege-systems/nexus/backend/internal/platform/eid/rp"
)

// On the mock rail the profile's eID screens read the canned citizen's record
// from the rail itself: without this every one of them answered 502, because
// the reads went to the real CA with no relying-party secret.
func TestTheMockRailAnswersThePersonReads(t *testing.T) {
	t.Setenv("ENVIRONMENT", "development")
	t.Setenv("EID_MOCK_MODE", "true")
	rp := NewEIDService().RP()
	for _, resource := range []string{"summary", "certificates", "devices", "activity", "children", "representations"} {
		body, status, err := rp.PersonPKI(context.Background(), resource, "mock-etsi", "limit=20&offset=0")
		if err != nil || status != 200 || !json.Valid(body) {
			t.Errorf("%s: status %d, err %v, body %s", resource, status, err, body)
		}
	}
	if _, _, err := rp.PersonPKI(context.Background(), "passwords", "mock-etsi", ""); !errors.Is(err, coreeid.ErrUnknownPersonResource) {
		t.Errorf("an unknown resource: err %v, want ErrUnknownPersonResource", err)
	}
	reps, err := rp.Representations(context.Background(), "mock-etsi")
	if err != nil || len(reps) == 0 {
		t.Errorf("representations: %v, %v", reps, err)
	}
}
