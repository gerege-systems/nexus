/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"errors"
	"fmt"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/support"
)

// What a bulk row and a failed invitation may say to the operator: a sentinel
// written for them, quoted; anything else, a fixed sentence and never the
// error's own text, which can describe the schema or quote the mail provider.
func TestRowAndInviteErrorsNeverEchoInternalText(t *testing.T) {
	const internal = `pq: relation "registry.tenants" does not exist`

	for _, sentinel := range []error{
		ErrInvalidSlug, ErrNameRequired, ErrAdminEmailRequired, ErrPersonNotVerified,
		ErrNotAPerson,
	} {
		if got := bulkRowError(fmt.Errorf("wrapped: %w", sentinel), "slug"); !strings.Contains(got, sentinel.Error()) {
			t.Errorf("a row refused with %q reads %q; the operator should be told why", sentinel, got)
		}
	}

	if got := bulkRowError(errors.New(internal), "slug"); got != operator.GenericFailure {
		t.Errorf("an internal failure reads %q on the row, want the generic sentence", got)
	}

	if got := inviteFailure(support.ErrMailNotConfigured); got != support.ErrMailNotConfigured.Error() {
		t.Errorf("no mail reads %q; that is the one cause the operator can act on", got)
	}
	if got := inviteFailure(fmt.Errorf("send the link: %s", internal)); strings.Contains(got, "registry") {
		t.Errorf("a failed invitation echoes the error: %q", got)
	}
}
