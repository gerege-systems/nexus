/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package dwh

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/gemini"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/llm"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
)

// The load fills the marts from every organisation, the BI screen reads them,
// and SQL a model wrote can read the warehouse and nothing else — not the
// registry beside it, and not a write dressed up as a SELECT.
func TestTheWarehouseIsLoadedReadAndAskedOnlyAboutItself(t *testing.T) {
	pool := optest.Pool(t)
	service := New(operator.New(pool), pool)
	ctx := context.Background()

	tenant, _ := optest.Tenant(t, pool)
	if _, err := pool.Exec(ctx,
		`INSERT INTO registry.usage_events (tenant_id, day, metric, value) VALUES ($1::uuid, CURRENT_DATE, 'actions', 7)
		 ON CONFLICT (tenant_id, day, metric) DO UPDATE SET value = 7`, tenant); err != nil {
		t.Fatal(err)
	}

	// A platform-level event — no organisation — is in every real trail.
	if _, err := pool.Exec(ctx, `INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource)
		VALUES (NULL, 'dwh-test', 'session.sign_in_failed', 'session')`); err != nil {
		t.Fatal(err)
	}

	if err := service.Load(ctx); err != nil {
		t.Fatalf("load: %v", err)
	}
	var value int64
	if err := pool.QueryRow(ctx,
		`SELECT u.value FROM dwh.fact_usage_daily u JOIN dwh.dim_organisation o USING (organisation_id)
		  WHERE o.organisation_id = $1::uuid AND u.metric = 'actions' AND u.day = CURRENT_DATE`, tenant).Scan(&value); err != nil || value != 7 {
		t.Fatalf("the loaded usage = %d, %v; want 7", value, err)
	}

	overview, err := service.Overview(ctx)
	if err != nil {
		t.Fatalf("overview: %v", err)
	}
	if overview.Organisations == 0 || len(overview.Loads) != len(marts) || len(overview.Activity) != 30 || overview.UsageMonth["actions"] < 7 {
		t.Errorf("overview = %+v; want the organisation, every mart's load, 30 days and this month's actions", overview)
	}

	rows, err := service.run(ctx, "SELECT count(*) AS n FROM dim_organisation")
	if err != nil || !strings.Contains(string(rows), `"n"`) {
		t.Errorf("a warehouse query = %s, %v; want its rows", rows, err)
	}
	for _, query := range []string{
		"SELECT count(*) FROM registry.tenants",
		"SELECT email FROM registry.users",
		"WITH gone AS (DELETE FROM loads RETURNING 1) SELECT * FROM gone",
	} {
		if _, err := service.run(ctx, query); err == nil {
			t.Errorf("%q ran; the model's SQL must reach the warehouse only, and only to read", query)
		}
	}
	var loads int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM dwh.loads`).Scan(&loads); err != nil || loads != len(marts) {
		t.Errorf("dwh.loads has %d rows, %v; nothing the model wrote may remove them", loads, err)
	}

	// The whole question, with a model that fences its JSON as they do.
	defer func(real func() llm.Generator) { chat = real }(chat)
	chat = func() llm.Generator {
		return answering("```json\n{\"sql\": \"SELECT name FROM dim_organisation;\", \"explanation\": \"нэрс\"}\n```")
	}
	answer, err := service.Ask(ctx, "Ямар байгууллагууд байна?")
	var names []map[string]any
	if err != nil || json.Unmarshal(answer.Rows, &names) != nil || len(names) == 0 || answer.SQL != "SELECT name FROM dim_organisation" {
		t.Errorf("Ask = %+v, %v; want the organisations' names", answer, err)
	}
}

// The loader runs as the login role in production (gerege_nexus_api), never as
// the superuser these tests connect as: what it does to each table, that role
// must be allowed — every mart is deleted and filled, and loads is upserted.
func TestTheLoginRoleMayLoadTheWarehouse(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	need := map[string][]string{"loads": {"SELECT", "INSERT", "UPDATE", "DELETE"}}
	for _, m := range marts {
		need[m.name] = []string{"SELECT", "INSERT", "DELETE"}
	}
	for table, privileges := range need {
		for _, p := range privileges {
			var ok bool
			if err := pool.QueryRow(ctx, `SELECT has_table_privilege('gerege_nexus_api', 'dwh.' || $1, $2)`, table, p).
				Scan(&ok); err != nil || !ok {
				t.Errorf("gerege_nexus_api lacks %s on dwh.%s (%v)", p, table, err)
			}
		}
	}
}

func TestOnlyOneSelectIsTaken(t *testing.T) {
	for query, ok := range map[string]bool{
		"SELECT 1": true,
		"  with x as (select 1) select * from x;": true,
		"SELECT 1; DELETE FROM loads":             false,
		"DELETE FROM loads":                       false,
		"selectx FROM loads":                      false,
	} {
		if _, err := selectOnly(query); (err == nil) != ok {
			t.Errorf("selectOnly(%q) = %v; want accepted=%v", query, err, ok)
		}
	}
}

type answering string

func (a answering) GenerateContent(context.Context, gemini.Request) (gemini.Response, error) {
	return gemini.Response{Candidates: []gemini.Candidate{{Content: gemini.Content{Parts: []gemini.Part{{Text: string(a)}}}}}}, nil
}
