/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
	"github.com/gerege-systems/nexus/backend/internal/console/support"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// consoleContext is what RequireOperator hands a handler: the session, and the
// operator's database role. Every export test goes through it, because the
// export's first bug was invisible from context.Background() — a test that
// never wears the console's role cannot see that the export forgot to take it
// off.
func consoleContext(sess operator.Session) context.Context {
	return operator.Scoped(operator.WithSession(context.Background(), sess))
}

// The export reads the schema an organisation's tables are actually in.
//
// This is the test the export never had, and its absence is why a schema
// rename could break the whole screen without anything going red: every claim
// worth making here — that the rows come back, that they are the right
// organisation's, that a sibling's are not in the bundle — is a claim about
// what PostgreSQL answers, and none of them can be made without a database.
func TestTheExportReturnsTheOrganisationsOwnRows(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	op := operator.New(pool)
	service := New(op, Deps{DB: pool, Support: support.New(op, support.Deps{DB: pool})})
	account, _ := optest.Account(t, pool, operator.RoleOperator)
	sess := optest.Session(account)

	mine, _ := optest.Tenant(t, pool)
	theirs, _ := optest.Tenant(t, pool)

	// audit_events is the one table every deployment has rows in, carries a
	// tenant_id, and needs no module installed to write to.
	for _, tenant := range []string{mine, theirs} {
		if _, err := pool.Exec(ctx,
			`INSERT INTO workspace.audit_events (tenant_id, action, resource, details)
			 VALUES ($1::uuid, 'export.test', 'test', '{}'::jsonb)`, tenant); err != nil {
			t.Fatalf("write an audit row: %v", err)
		}
	}

	bundle, err := service.ExportTenant(consoleContext(sess), sess, mine)
	if err != nil {
		t.Fatalf("export: %v", err)
	}

	rows := bundle.Tables["audit_events"]
	if len(rows) == 0 {
		t.Fatal("the bundle has no audit rows; the export read nothing")
	}
	for _, row := range rows {
		if got := toString(row["tenant_id"]); got != mine {
			t.Fatalf("the bundle carries a row belonging to %s, not %s", got, mine)
		}
	}
}

// moduleTable creates a table the way a module's migration would — in the
// workspace schema, with a tenant_id, isolated by row-level security, reachable
// by the API's own role through platform_path — and a credential-shaped column
// beside a business one. The operator role holds no grant on it, which is the
// shape of every table the export used to leave out.
func moduleTable(t *testing.T, pool *pgxpool.Pool) string {
	t.Helper()
	ctx := context.Background()
	name := fmt.Sprintf("export_test_module_%d", time.Now().UnixNano())
	qualified := pgx.Identifier{exportSchema, name}.Sanitize()
	statements := []string{
		`CREATE TABLE ` + qualified + ` (
			id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
			tenant_id uuid NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
			invoice_number varchar(64) NOT NULL,
			api_token_ciphertext varchar(256) NOT NULL)`,
		`ALTER TABLE ` + qualified + ` ENABLE ROW LEVEL SECURITY`,
		`ALTER TABLE ` + qualified + ` FORCE ROW LEVEL SECURITY`,
		`CREATE POLICY tenant_isolation ON ` + qualified + ` TO gerege_nexus_tenant
			USING (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid)`,
	}
	var apiRole bool
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api')`).Scan(&apiRole); err != nil {
		t.Fatalf("look for the API role: %v", err)
	}
	if apiRole {
		statements = append(statements,
			`GRANT SELECT ON `+qualified+` TO gerege_nexus_api`,
			`CREATE POLICY platform_path ON `+qualified+` TO gerege_nexus_api USING (true) WITH CHECK (true)`)
	}
	for _, statement := range statements {
		if _, err := pool.Exec(ctx, statement); err != nil {
			t.Fatalf("create the module table: %v", err)
		}
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DROP TABLE IF EXISTS `+qualified)
	})
	return name
}

// The export behind the console's own role sees every table the organisation
// has rows in — the platform's, a module's — and leaves the credentials out.
//
// Before the fix this returned 200 with audit_events and little else:
// push_tokens and every module table were invisible to the operator role and
// simply absent from the file.
func TestTheExportThroughTheConsoleSeesEveryTableAndNoCredential(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	op := operator.New(pool)
	service := New(op, Deps{DB: pool, Support: support.New(op, support.Deps{DB: pool})})
	account, _ := optest.Account(t, pool, operator.RoleOperator)
	sess := optest.Session(account)

	mine, _ := optest.Tenant(t, pool)
	theirs, _ := optest.Tenant(t, pool)
	module := moduleTable(t, pool)

	// Written on the platform path, under the organisation each row really
	// belongs to — a fixture seeded under the wrong tenant would prove nothing
	// about isolation.
	for _, tenant := range []string{mine, theirs} {
		userID, _ := optest.Person(t, pool, tenant)
		if _, err := pool.Exec(ctx,
			`INSERT INTO workspace.push_tokens (tenant_id, user_id, provider, token_hash, token_ciphertext)
			 VALUES ($1::uuid, $2::uuid, 'FCM', $3, 'sealed-push-token')`,
			tenant, userID, fmt.Sprintf("push-token-digest-%s", tenant)); err != nil {
			t.Fatalf("write a push token: %v", err)
		}
		if _, err := pool.Exec(ctx,
			`INSERT INTO `+pgx.Identifier{exportSchema, module}.Sanitize()+
				` (tenant_id, invoice_number, api_token_ciphertext) VALUES ($1::uuid, 'INV-1', 'sealed-api-token')`,
			tenant); err != nil {
			t.Fatalf("write a module row: %v", err)
		}
	}

	// The bug, stated: the console's role cannot read these tables at all.
	if _, err := pool.Exec(consoleContext(sess), `SELECT 1 FROM workspace.push_tokens LIMIT 1`); err == nil {
		t.Fatal("the operator role can read workspace.push_tokens; pick a table it cannot, or this test guards nothing")
	}

	bundle, err := service.ExportTenant(consoleContext(sess), sess, mine)
	if err != nil {
		t.Fatalf("export: %v", err)
	}

	for table, forbidden := range map[string][]string{
		"push_tokens": {"token_hash", "token_ciphertext"},
		module:        {"api_token_ciphertext"},
	} {
		rows := bundle.Tables[table]
		if len(rows) != 1 {
			t.Errorf("%s: %d rows in the bundle, want the organisation's one", table, len(rows))
			continue
		}
		if got := toString(rows[0]["tenant_id"]); got != mine {
			t.Errorf("%s: the bundle carries a row belonging to %s, not %s", table, got, mine)
		}
		for _, column := range forbidden {
			if _, present := rows[0][column]; present {
				t.Errorf("%s.%s is in the bundle; it is a credential", table, column)
			}
			if !slices.Contains(bundle.Withheld[table], column) {
				t.Errorf("%s.%s is not reported as withheld (got %v)", table, column, bundle.Withheld[table])
			}
		}
	}
	if got := bundle.Tables[module]; len(got) == 1 && got[0]["invoice_number"] != "INV-1" {
		t.Errorf("%s: the business column did not come back: %v", module, got[0])
	}

	// And nothing is missing: every table in the catalog holding a row of this
	// organisation is in the bundle, counted by a superuser that sees them all.
	for table, count := range rowsPerTable(t, pool, mine) {
		if got := len(bundle.Tables[table]); got != count && !slices.Contains(bundle.Truncated, table) {
			t.Errorf("%s: %d rows in the bundle, %d in the database", table, got, count)
		}
	}
}

// rowsPerTable counts one organisation's rows in every table of the export's
// schema that carries a tenant_id, asked of pg_class independently of the
// listing under test.
func rowsPerTable(t *testing.T, pool *pgxpool.Pool, tenantID string) map[string]int {
	t.Helper()
	ctx := context.Background()
	rows, err := pool.Query(ctx, `
		SELECT c.relname::text
		  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
		 WHERE n.nspname = $1 AND c.relkind IN ('r', 'p') AND NOT c.relispartition
		   AND EXISTS (SELECT 1 FROM pg_attribute a
		                WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)`,
		exportSchema)
	if err != nil {
		t.Fatalf("list the tables: %v", err)
	}
	tables, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		t.Fatalf("read the tables: %v", err)
	}
	counts := map[string]int{}
	for _, table := range tables {
		var count int
		if err := pool.QueryRow(ctx,
			`SELECT count(*) FROM `+pgx.Identifier{exportSchema, table}.Sanitize()+` WHERE tenant_id = $1::uuid`,
			tenantID).Scan(&count); err != nil {
			t.Fatalf("count %s: %v", table, err)
		}
		if count > 0 {
			counts[table] = count
		}
	}
	return counts
}

// Under gerege_nexus_api (migration 00115) the export is complete through the
// platform_path policies, and a table without one fails the export by name
// instead of coming back empty.
//
// TEST_DATABASE_URL is a superuser, which reads everything regardless; the
// role is worn inside a transaction so the check is made as the role
// production will switch to.
func TestTheExportAsTheAPIRoleRefusesATableItCannotRead(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	var apiRole bool
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api')`).Scan(&apiRole); err != nil {
		t.Fatalf("look for the API role: %v", err)
	}
	if !apiRole {
		testutil.Skip(t, "gerege_nexus_api does not exist (run the migrations up to 00115)")
	}

	mine, _ := optest.Tenant(t, pool)
	module := moduleTable(t, pool)
	if _, err := pool.Exec(ctx,
		`INSERT INTO `+pgx.Identifier{exportSchema, module}.Sanitize()+
			` (tenant_id, invoice_number, api_token_ciphertext) VALUES ($1::uuid, 'INV-1', 'sealed')`,
		mine); err != nil {
		t.Fatalf("write a module row: %v", err)
	}

	asAPI := func(t *testing.T, prepare string, check func(tx pgx.Tx)) {
		t.Helper()
		tx, err := pool.Begin(ctx)
		if err != nil {
			t.Fatalf("begin: %v", err)
		}
		defer func() { _ = tx.Rollback(context.Background()) }()
		if prepare != "" {
			if _, err := tx.Exec(ctx, prepare); err != nil {
				t.Fatalf("prepare: %v", err)
			}
		}
		if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_api`); err != nil {
			t.Fatalf("become the API role: %v", err)
		}
		check(tx)
	}

	asAPI(t, "", func(tx pgx.Tx) {
		tables, err := exportableTables(ctx, tx)
		if err != nil {
			t.Fatalf("the API role cannot export the schema: %v", err)
		}
		i := slices.IndexFunc(tables, func(spec exportTableSpec) bool { return spec.name == module })
		if i < 0 {
			t.Fatalf("%s is not in the listing", module)
		}
		rows, _, err := exportTable(ctx, tx, tables[i], mine)
		if err != nil {
			t.Fatalf("export %s: %v", module, err)
		}
		if len(rows) != 1 {
			t.Fatalf("%s: %d rows as the API role, want 1", module, len(rows))
		}
	})

	// The migration that forgot its platform_path policy. Dropped inside the
	// transaction, so the rollback puts it back.
	asAPI(t, `DROP POLICY platform_path ON `+pgx.Identifier{exportSchema, module}.Sanitize(), func(tx pgx.Tx) {
		_, err := exportableTables(ctx, tx)
		if err == nil {
			t.Fatalf("the export listed %s although the API role reads none of its rows", module)
		}
		if !strings.Contains(err.Error(), module) {
			t.Fatalf("the refusal does not name the table: %v", err)
		}
	})
}

// credentialWords is broader than the export's rule on purpose: it is what a
// reviewer would want to look at, not what is certainly a secret.
var credentialWords = []string{
	"hash", "secret", "secrets", "cipher", "ciphertext", "token", "tokens",
	"password", "passwd", "pin", "totp", "otp", "nonce", "salt",
	"credential", "credentials", "private", "key", "keys", "pem",
	"verifier", "verification",
}

// reviewedColumns are credential-looking names that were looked at and are
// the organisation's data. Adding a name here is a claim somebody can read.
// Keyed by table.column, so a module's column of the same name gets no pass.
var reviewedColumns = map[string]string{
	"audit_events.hash":                 "the organisation's own chain digest (00117)",
	"audit_events.prev_hash":            "the organisation's own chain digest (00117)",
	"esign_sign_sessions.document_hash": "what the signature was over",
	"ai_prompts.prompt_key":             "a prompt's name",
	"report_schedules.report_key":       "a report's name",
}

// No column that looks like a credential reaches an export without a decision.
//
// The export's deny-list is by name, and a name nobody anticipated slips past
// it. This walks every column the export would write — platform and module
// tables alike — and fails for each credential-looking one that is neither
// withheld by withheldColumn nor written down in reviewedColumns.
func TestNoCredentialLookingColumnIsExportedUnreviewed(t *testing.T) {
	pool := optest.Pool(t)
	tables, err := exportableTables(context.Background(), pool)
	if err != nil {
		t.Fatalf("list the exportable tables: %v", err)
	}
	if len(tables) == 0 {
		t.Fatal("no exportable table was found; this test is asserting nothing")
	}
	for _, table := range tables {
		for _, column := range table.columns {
			words := strings.Split(strings.ToLower(column), "_")
			looks := slices.ContainsFunc(credentialWords, func(word string) bool { return slices.Contains(words, word) })
			if _, reviewed := reviewedColumns[table.name+"."+column]; looks && !reviewed {
				t.Errorf("%s.%s looks like a credential and would be exported. Either withhold it "+
					"(withheldWords/withheldPhrases in export.go) or add it to reviewedColumns here with the reason.",
					table.name, column)
			}
		}
	}
}

// toString reads a uuid column back out of the generic row map, whatever
// concrete type the driver decoded it into.
func toString(v any) string {
	switch value := v.(type) {
	case string:
		return value
	case [16]byte:
		return uuidString(value)
	case interface{ String() string }:
		return value.String()
	default:
		return ""
	}
}

func uuidString(b [16]byte) string {
	const hexDigits = "0123456789abcdef"
	out := make([]byte, 0, 36)
	for i, c := range b {
		if i == 4 || i == 6 || i == 8 || i == 10 {
			out = append(out, '-')
		}
		out = append(out, hexDigits[c>>4], hexDigits[c&0x0f])
	}
	return string(out)
}
