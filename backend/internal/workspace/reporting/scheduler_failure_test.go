/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package reporting

import (
	"errors"
	"fmt"
	"strings"
	"testing"
)

// last_error is shown to the organisation's administrators: it may name the
// step a run failed at, never quote the database or the mail provider.
func TestRunFailureNeverStoresInternalText(t *testing.T) {
	const internal = `ERROR: relation "workspace.secret_table" does not exist (SQLSTATE 42P01)`
	cases := []struct {
		err  error
		want string
	}{
		{&runStage{"the report query failed", errors.New(internal)}, "the report query failed"},
		{fmt.Errorf("wrapped: %w", &runStage{"the report could not be delivered", errors.New(internal)}), "the report could not be delivered"},
		{ErrDeliveryNotConfigured, ErrDeliveryNotConfigured.Error()},
		{errors.New(internal), "the report could not be produced"},
	}
	for _, c := range cases {
		got := runFailure(c.err)
		if got != c.want {
			t.Errorf("runFailure(%v) = %q, want %q", c.err, got, c.want)
		}
		if strings.Contains(got, "relation") {
			t.Errorf("runFailure leaked internal text: %q", got)
		}
	}
}
