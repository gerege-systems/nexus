/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
)

// The catalogue changes only after the request to change it is in the trail:
// a sync with no reason is refused before it runs, not after.
func TestACatalogSyncIsRecordedBeforeItRuns(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	runs, recordedFirst := 0, false
	service := New(op, Deps{SyncCatalog: func(context.Context) (bool, error) {
		runs++
		recordedFirst = optest.AuditCount(t, pool, account.ID, "catalog.sync") == runs
		return true, nil
	}})
	sync := func(body string) int {
		request := httptest.NewRequest(http.MethodPost, "/api/platform/v1/catalog/sync", strings.NewReader(body))
		request = request.WithContext(operator.WithSession(request.Context(), optest.Session(account)))
		recorder := httptest.NewRecorder()
		op.RequireAudit(http.HandlerFunc(service.handleCatalogSyncRoute)).ServeHTTP(recorder, request)
		return recorder.Code
	}

	// The console asks for no reason (7b4d3429); the audit row is still
	// written before the sync runs.
	if code := sync(`{}`); code != http.StatusOK || runs != 1 || !recordedFirst {
		t.Errorf("a sync answered %d after %d runs; recorded first: %v", code, runs, recordedFirst)
	}
}
