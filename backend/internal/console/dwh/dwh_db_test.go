/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package dwh

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
	"github.com/gerege-systems/nexus/backend/internal/platform/llm"
	"github.com/gerege-systems/nexus/backend/internal/platform/llm/gemini"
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

// SQL a model wrote runs inside dwh.ask as the warehouse's reader, and the
// reader cannot be left: a role change inside the query is refused by
// PostgreSQL, a table outside dwh is refused for want of privilege, a write is
// refused, and the function will not run without its read-only transaction and
// timeout. Asked through the console's own pool, as gerege_nexus_operator.
func TestTheModelsSQLRunsAsTheReaderAndCannotLeaveIt(t *testing.T) {
	pool := optest.Pool(t)
	service := New(operator.New(pool), pool)
	ctx := context.Background()

	rows, err := service.query(ctx, "SELECT current_user::text AS who")
	if err != nil || !strings.Contains(string(rows), `"gerege_nexus_dwh_reader"`) {
		t.Fatalf("the model's SQL ran as %s (%v); want gerege_nexus_dwh_reader", rows, err)
	}
	for query, code := range map[string]string{
		// A role change from inside the query: refused in a security-definer function.
		"SELECT set_config('role', 'none', true) AS r": "42501",
		// Outside the warehouse: the reader has no USAGE on these schemas.
		"SELECT count(*) AS n FROM registry.users":             "42501",
		"SELECT count(*) AS n FROM workspace.memberships":      "42501",
		"SELECT count(*) AS n FROM operator.operator_accounts": "42501",
		// A write: refused (the transaction is read-only and the reader holds
		// no write privilege); any database error will do.
		"WITH gone AS (DELETE FROM loads RETURNING 1) SELECT * FROM gone": "",
		// A second statement: one cursor cannot hold two.
		"SELECT 1 AS n; SELECT 2 AS n": "",
	} {
		_, err := service.query(ctx, query)
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || (code != "" && pgErr.Code != code) {
			t.Errorf("%q: %v; want the database to refuse it (SQLSTATE %q)", query, err, code)
		}
	}

	// The cap is counted in the function, not written into SQL around the
	// query: a thousand rows come back as maxRows, and a query that closes a
	// parenthesis to step out of a wrapper finds no wrapper — on its own it is
	// not SQL at all.
	rows, err = service.query(ctx, "SELECT g AS n FROM generate_series(1, 1000) AS g")
	var capped []map[string]any
	if err != nil || json.Unmarshal(rows, &capped) != nil || len(capped) != maxRows {
		t.Errorf("a thousand-row query came back with %d rows (%v); want the cap, %d", len(capped), err, maxRows)
	}
	escape := "SELECT 1 AS n) AS q, generate_series(1, 1000) AS g) AS answer --"
	_, err = service.query(ctx, escape)
	var syntax *pgconn.PgError
	if !errors.As(err, &syntax) || syntax.Code != "42601" {
		t.Errorf("%q: %v; want a syntax error (42601), there being no wrapper for it to close", escape, err)
	}

	// The function itself refuses a read-write transaction and a missing timeout.
	for name, setup := range map[string]struct {
		options pgx.TxOptions
		timeout string
	}{
		"read-write":   {pgx.TxOptions{}, "5s"},
		"no timeout":   {pgx.TxOptions{AccessMode: pgx.ReadOnly}, "0"},
		"long timeout": {pgx.TxOptions{AccessMode: pgx.ReadOnly}, "1min"},
	} {
		bound := operator.Scoped(ctx)
		tx, err := pool.BeginTx(bound, setup.options)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := tx.Exec(bound, "SELECT set_config('statement_timeout', $1, true)", setup.timeout); err != nil {
			t.Fatal(err)
		}
		var out json.RawMessage
		err = tx.QueryRow(bound, `SELECT dwh.ask('SELECT 1 AS n', 1)`).Scan(&out)
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || pgErr.Code != "25000" {
			t.Errorf("%s: dwh.ask answered %s, %v; want SQLSTATE 25000", name, out, err)
		}
		_ = tx.Rollback(bound)
	}
}

// The reader is what the model's SQL runs as, so what it may do is the
// question's whole reach: no login, no inheritance, a member of no role, USAGE
// on dwh and SELECT on its tables, and nothing on the platform's own schemas.
// dwh.ask is the reader's, and only the console's role may call it.
func TestTheReaderSeesTheWarehouseAndNothingElse(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	const reader = "gerege_nexus_dwh_reader"

	var login, inherit, super, bypass, createRole, createDB bool
	var memberOf int
	if err := pool.QueryRow(ctx, `
		SELECT r.rolcanlogin, r.rolinherit, r.rolsuper, r.rolbypassrls, r.rolcreaterole, r.rolcreatedb,
		       (SELECT count(*) FROM pg_auth_members m WHERE m.member = r.oid)
		  FROM pg_roles r WHERE r.rolname = $1`, reader).
		Scan(&login, &inherit, &super, &bypass, &createRole, &createDB, &memberOf); err != nil {
		t.Fatalf("read %s: %v", reader, err)
	}
	if login || inherit || super || bypass || createRole || createDB || memberOf != 0 {
		t.Errorf("%s: login=%v inherit=%v super=%v bypassrls=%v createrole=%v createdb=%v member of %d role(s); want none of them",
			reader, login, inherit, super, bypass, createRole, createDB, memberOf)
	}

	for schema, want := range map[string]bool{"dwh": true, "registry": false, "workspace": false, "operator": false} {
		var usage, create bool
		if err := pool.QueryRow(ctx, `SELECT has_schema_privilege($1::name, $2::name, 'USAGE'), has_schema_privilege($1::name, $2::name, 'CREATE')`,
			reader, schema).Scan(&usage, &create); err != nil {
			t.Fatal(err)
		}
		if usage != want || create {
			t.Errorf("%s on schema %s: usage=%v create=%v; want usage=%v and no create", reader, schema, usage, create, want)
		}
	}

	extra, err := pool.Query(ctx, `
		SELECT n.nspname || '.' || c.relname || ' ' || p.privilege
		  FROM pg_class c
		  JOIN pg_namespace n ON n.oid = c.relnamespace
		 CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) AS p(privilege)
		 WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f')
		   AND n.nspname IN ('registry', 'workspace', 'operator', 'dwh')
		   AND has_table_privilege($1::name, c.oid, p.privilege)
		   AND NOT (n.nspname = 'dwh' AND p.privilege = 'SELECT')
		 ORDER BY 1`, reader)
	if err != nil {
		t.Fatal(err)
	}
	granted, err := pgx.CollectRows(extra, pgx.RowTo[string])
	if err != nil {
		t.Fatal(err)
	}
	for _, g := range granted {
		t.Errorf("%s holds %s; it may only read the warehouse", reader, g)
	}
	for _, m := range append([]string{"loads"}, martNames()...) {
		var ok bool
		if err := pool.QueryRow(ctx, `SELECT has_table_privilege($1::name, 'dwh.' || $2, 'SELECT')`, reader, m).Scan(&ok); err != nil || !ok {
			t.Errorf("%s cannot read dwh.%s (%v)", reader, m, err)
		}
	}

	var owner string
	var definer, public, operatorRole, api, tenant bool
	if err := pool.QueryRow(ctx, `
		SELECT pg_get_userbyid(p.proowner)::text, p.prosecdef,
		       EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
		                WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'),
		       has_function_privilege('gerege_nexus_operator', p.oid, 'EXECUTE'),
		       has_function_privilege('gerege_nexus_api', p.oid, 'EXECUTE'),
		       has_function_privilege('gerege_nexus_tenant', p.oid, 'EXECUTE')
		  FROM pg_proc p WHERE p.oid = 'dwh.ask(text, integer)'::regprocedure`).
		Scan(&owner, &definer, &public, &operatorRole, &api, &tenant); err != nil {
		t.Fatalf("read dwh.ask: %v", err)
	}
	if owner != reader || !definer || public || !operatorRole || api || tenant {
		t.Errorf("dwh.ask: owner=%s definer=%v public=%v operator=%v api=%v tenant=%v; want %s's, definer, the operator role alone",
			owner, definer, public, operatorRole, api, tenant, reader)
	}
}

func martNames() []string {
	names := make([]string, 0, len(marts))
	for _, m := range marts {
		names = append(names, m.name)
	}
	return names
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

// A denied call to dwh.ask itself is the deployment's fault (00210 ran
// without a superuser) and is told apart from the model's SQL being denied
// inside it, which carries the function's PL/pgSQL context.
func TestADeniedCallToAskIsToldFromADeniedQuery(t *testing.T) {
	for name, c := range map[string]struct {
		err error
		off bool
	}{
		"the call":     {fmt.Errorf("dwh: run the model's query: %w", &pgconn.PgError{Code: "42501", Message: "permission denied for function ask"}), true},
		"the query":    {&pgconn.PgError{Code: "42501", Where: "PL/pgSQL function dwh.ask(text,integer) line 29 at OPEN"}, false},
		"syntax":       {&pgconn.PgError{Code: "42601"}, false},
		"not postgres": {errors.New("connection closed"), false},
	} {
		if got := askIsOff(c.err); got != c.off {
			t.Errorf("%s: askIsOff = %v; want %v", name, got, c.off)
		}
	}
}

type answering string

func (a answering) GenerateContent(context.Context, gemini.Request) (gemini.Response, error) {
	return gemini.Response{Candidates: []gemini.Candidate{{Content: gemini.Content{Parts: []gemini.Part{{Text: string(a)}}}}}}, nil
}
