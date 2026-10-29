package tenants

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/dbguard"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"

	"github.com/jackc/pgx/v5"
)

// Handing an organisation its data back.
//
// This is the one place the console reads what an organisation keeps, and it
// is worth being explicit about why that is not a hole in everything CP-1
// built. The console's ordinary powers stop at metadata: its database role can
// SELECT ten named tables and no others, so no handler here can wander into a
// customer's invoices. The export does not use that role. It runs on the
// platform path, deliberately, for one purpose the plan names — an
// organisation being deleted must be able to leave with its data — and it
// pays for that with every control there is:
//
//	a capability only two roles hold, a second factor within five minutes,
//	an audit row naming the organisation, and a log line.
//
// The alternative designs are worse. A console that could never produce the
// data would make deletion a data loss event; a console whose *ordinary* role
// could read every table would make the export cheap and the isolation
// theatre. One audited exception is the honest shape.
//
// "Runs on the platform path" has to be done, not just said. For a long time
// this comment claimed it while RequireOperator's AsOperator marker rode along
// on the request context, so every query here ran as the operator role:
// information_schema showed that role only the ten tables it may read, the
// tables it may read without a policy answered with no rows, and an export
// returned 200 with almost nothing in it — ahead of a deletion. The context is
// now stepped off the operator role explicitly (dbguard.OnPlatformPath), and
// the listing refuses to proceed when the role it runs as cannot see every
// row of a table, so the same mistake fails loudly instead of quietly.

// exportRowCap bounds each table in a bundle.
//
// An export is a file somebody downloads through a browser, and an
// organisation with two million stock movements would produce one nobody can
// open and a request nobody can serve. Truncation is reported in the bundle
// rather than silently applied — a partial export presented as complete is
// how somebody discovers, after the deletion, that it was not.
const exportRowCap = 50_000

// exportSchema is where an organisation's own tables live — the platform's and,
// since modules migrate into the same schema (appinstall/migrate.go), every
// installed module's. Both halves of the export read it — the listing and the
// rows — so that a schema rename moves them together or not at all.
const exportSchema = "workspace"

// ExportBundle is an organisation's data, table by table.
type ExportBundle struct {
	Tenant     operator.TenantState `json:"tenant"`
	ExportedAt time.Time            `json:"exported_at"`
	ExportedBy string               `json:"exported_by"`
	// Tables maps a table name to its rows. Keys are whatever the schema had
	// at the time; a module added next year appears here without this file
	// changing, which is the property that keeps an export from quietly
	// falling behind the platform.
	Tables map[string][]map[string]any `json:"tables"`
	// Truncated names the tables that hit the cap, so nobody has to count.
	Truncated []string `json:"truncated"`
	// Withheld names, per table, the columns left out because they are
	// credentials (see withheldColumn). Reported for the same reason as
	// Truncated: a column missing from a file somebody will restore from should
	// be a decision they can read, not a gap they discover.
	Withheld map[string][]string `json:"withheld"`
}

// ExportTenant assembles the bundle.
//
// The caller has already been authorised: the route requires CapTenantDelete
// and a recent second factor (handlers.go). Nothing in here re-checks that, and
// nothing in here may be reached from a route that does not.
func (s *Service) ExportTenant(ctx context.Context, sess operator.Session, tenantID string) (ExportBundle, error) {
	state, err := s.op.StateOf(ctx, tenantID)
	if err != nil {
		return ExportBundle{}, err
	}

	// Audited first. An export that failed half way through has still been an
	// attempt to read an organisation's data, and the trail should say so.
	if err := s.op.Record(ctx, sess, operator.Change{
		Action:     "tenant.export",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     "export before deletion or at the organisation's request",
		After:      map[string]any{"slug": state.Slug},
	}, nil); err != nil {
		return ExportBundle{}, err
	}

	bundle := ExportBundle{
		Tenant:     state,
		ExportedAt: time.Now(),
		ExportedBy: sess.Email,
		Tables:     map[string][]map[string]any{},
		Truncated:  []string{},
		Withheld:   map[string][]string{},
	}

	// The platform path, not the console's role. See the note above. The
	// state lookup and the audit row above stay on the operator role; only the
	// reads of the organisation's own tables step off it.
	exportCtx, cancel := context.WithTimeout(dbguard.OnPlatformPath(ctx), 2*time.Minute)
	defer cancel()

	// One read-only snapshot. Read-only because the platform path can write
	// anywhere, and nothing this function grows into should be able to; one
	// snapshot because a bundle read table by table across a busy afternoon
	// is not a state the organisation was ever in — its invoice lines could
	// outnumber its invoices.
	tx, err := s.db.BeginTx(exportCtx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return ExportBundle{}, fmt.Errorf("control plane: begin the export: %w", err)
	}
	defer func() { _ = tx.Rollback(context.WithoutCancel(exportCtx)) }()

	tables, err := exportableTables(exportCtx, tx)
	if err != nil {
		return ExportBundle{}, err
	}
	for _, table := range tables {
		rows, truncated, err := exportTable(exportCtx, tx, table, tenantID)
		if err != nil {
			return ExportBundle{}, err
		}
		if len(table.withheld) > 0 {
			bundle.Withheld[table.name] = table.withheld
		}
		// An empty table is left out of the file. That is only safe because
		// exportableTables has already refused any table this role could not
		// read in full — empty here means the organisation has no rows.
		if len(rows) == 0 {
			continue
		}
		bundle.Tables[table.name] = rows
		if truncated {
			bundle.Truncated = append(bundle.Truncated, table.name)
		}
	}
	return bundle, nil
}

// querier is the one method both halves need, so a test can run them inside a
// transaction that has switched to another role.
type querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

// exportTableSpec is one table and what to read of it.
type exportTableSpec struct {
	name     string
	columns  []string // exported, in the table's own order
	withheld []string // left out; see withheldColumn
}

// exportableTablesStatement lists every table in the schema that carries a
// tenant_id, with its columns and whether the current role can read all of it.
//
// From pg_catalog rather than information_schema, which is the bug this was
// written to fix: information_schema.columns shows only columns the current
// role holds a privilege on, so the listing shrank to whatever the role
// running it could already read and could never notice what it was missing.
// pg_class and pg_attribute answer every role the same.
//
// Asked of the schema rather than listed here, for the same reason migration
// 00029 discovers the tables it protects: a list written by hand is a list
// that is wrong the first time somebody adds a table and does not think of
// this file.
//
// complete is true when a plain SELECT by this role returns every row:
//
//   - a superuser or BYPASSRLS role (the API as postgres, today), or
//   - a table without row-level security, or
//   - its owner, when security is not forced, or
//   - a permissive SELECT policy whose expression is literally `true` applies
//     to the role (the platform_path policy migration 00115 writes for
//     gerege_nexus_api) and no restrictive policy applies to it.
//
// Policies apply through has_privs_of_role (rowsecurity.c), which is
// pg_has_role(…, 'USAGE') — gerege_nexus_api is NOINHERIT, so the tenant and
// operator policies it is merely a member of do not count.
//
// Partitions are skipped: their rows are read through the partitioned parent,
// and listing both would put every row in the bundle twice.
const exportableTablesStatement = `
	SELECT c.relname::text,
	       (SELECT array_agg(a.attname::text ORDER BY a.attnum)
	          FROM pg_attribute a
	         WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped),
	       has_table_privilege(r.oid, c.oid, 'SELECT'),
	       (r.rolsuper OR r.rolbypassrls
	        OR NOT c.relrowsecurity
	        OR (c.relowner = r.oid AND NOT c.relforcerowsecurity)
	        OR (EXISTS (SELECT 1 FROM pg_policy p
	                     WHERE p.polrelid = c.oid AND p.polpermissive AND p.polcmd IN ('r', '*')
	                       AND (0::oid = ANY (p.polroles)
	                            OR EXISTS (SELECT 1 FROM unnest(p.polroles) pr
	                                        WHERE pr <> 0 AND pg_has_role(r.oid, pr, 'USAGE')))
	                       AND pg_get_expr(p.polqual, p.polrelid) = 'true')
	            AND NOT EXISTS (SELECT 1 FROM pg_policy p
	                             WHERE p.polrelid = c.oid AND NOT p.polpermissive AND p.polcmd IN ('r', '*')
	                               AND (0::oid = ANY (p.polroles)
	                                    OR EXISTS (SELECT 1 FROM unnest(p.polroles) pr
	                                                WHERE pr <> 0 AND pg_has_role(r.oid, pr, 'USAGE'))))))
	  FROM pg_class c
	  JOIN pg_namespace n ON n.oid = c.relnamespace
	  JOIN pg_roles r ON r.rolname = current_user
	 WHERE n.nspname = $1
	   AND c.relkind IN ('r', 'p')
	   AND NOT c.relispartition
	   AND EXISTS (SELECT 1 FROM pg_attribute t
	                WHERE t.attrelid = c.oid AND t.attname = 'tenant_id' AND NOT t.attisdropped)
	 ORDER BY c.relname`

// exportableTables is every table that carries a tenant_id, and refuses when
// any of them cannot be read in full by the role the export runs as.
//
// Refusing is the point. A table this role cannot read would come back empty
// and be left out of the bundle, and an export missing a table looks exactly
// like an organisation that never used it — which is how the operator role
// produced near-empty exports without an error anywhere. The answer names the
// table and what to fix, in the log; the operator sees the console's generic
// failure.
func exportableTables(ctx context.Context, db querier) ([]exportTableSpec, error) {
	rows, err := db.Query(ctx, exportableTablesStatement, exportSchema)
	if err != nil {
		return nil, fmt.Errorf("control plane: list the exportable tables: %w", err)
	}
	defer rows.Close()

	tables := make([]exportTableSpec, 0, 32)
	var unreadable []string
	for rows.Next() {
		var (
			name             string
			columns          []string
			canSelect, whole bool
		)
		if err := rows.Scan(&name, &columns, &canSelect, &whole); err != nil {
			return nil, fmt.Errorf("control plane: read a table name: %w", err)
		}
		if !canSelect || !whole {
			unreadable = append(unreadable, fmt.Sprintf("%s (select=%v all_rows=%v)", name, canSelect, whole))
			continue
		}
		spec := exportTableSpec{name: name}
		for _, column := range columns {
			if withheldColumn(name, column) {
				spec.withheld = append(spec.withheld, column)
				continue
			}
			spec.columns = append(spec.columns, column)
		}
		tables = append(tables, spec)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("control plane: list the exportable tables: %w", err)
	}
	if len(unreadable) > 0 {
		return nil, fmt.Errorf("control plane: the export cannot read every row of %s.{%s}; "+
			"grant SELECT and add a platform_path policy (docs/OPERATIONS.md)",
			exportSchema, strings.Join(unreadable, ", "))
	}
	return tables, nil
}

// exportTable reads one table's rows for one organisation.
//
// The identifiers are interpolated, which is only safe because they came from
// pg_catalog a moment ago and can therefore only name a table and columns that
// exist — never from a request — and they are quoted as SQL identifiers rather
// than Go strings. The tenant id stays a parameter.
//
// The schema is named once, in exportSchema, because it is the same answer as
// the one exportableTables asks the catalog for. Naming it twice is how this
// read `tenant.` after migration 00084 renamed the schema to `workspace`: the
// listing half followed the rename, this half did not, and every export since
// has failed on its first table with "relation does not exist".
func exportTable(ctx context.Context, db querier, table exportTableSpec, tenantID string) ([]map[string]any, bool, error) {
	columns := make([]string, len(table.columns))
	for i, column := range table.columns {
		columns[i] = pgx.Identifier{column}.Sanitize()
	}
	query := fmt.Sprintf(`SELECT %s FROM %s WHERE tenant_id = $1::uuid LIMIT $2`,
		strings.Join(columns, ", "), pgx.Identifier{exportSchema, table.name}.Sanitize())
	rows, err := db.Query(ctx, query, tenantID, exportRowCap+1)
	if err != nil {
		return nil, false, fmt.Errorf("control plane: export %s: %w", table.name, err)
	}
	collected, err := pgx.CollectRows(rows, pgx.RowToMap)
	if err != nil {
		return nil, false, fmt.Errorf("control plane: read %s: %w", table.name, err)
	}
	if len(collected) > exportRowCap {
		return collected[:exportRowCap], true, nil
	}
	return collected, false, nil
}

// Credentials stay behind.
//
// Now that the export sees every table, it also sees every session digest
// and sealed push token an organisation has. None
// of that is the organisation's data in any sense it could use — restoring a
// token hash elsewhere restores nothing, and a file that carries them turns a
// downloaded JSON into something worth stealing.
//
// A deny-list by column name, rather than an allow-list per table, because the
// export has to follow modules nobody here has read: an allow-list would drop
// every new business column until somebody edited this file, which is the
// quiet data loss the export exists to prevent. The cost is that a credential
// under an unexpected name would be exported, and that is what
// TestNoCredentialLookingColumnIsExportedUnreviewed is for — it lists every
// column in the schema whose name looks like a credential and fails until each
// one is either withheld here or written down there as reviewed.
//
// Matched on whole `_`-separated words, so `pinned_version` is not a PIN and
// `tokenizer` is not a token.

// withheldWords are words that make a column a credential wherever they appear.
var withheldWords = []string{
	"password", "passwd", "secret", "secrets", "cipher", "ciphertext",
	"token", "tokens", "totp", "otp", "pin", "nonce", "salt",
	"credential", "credentials", "verifier",
}

// withheldPhrases are adjacent words that do the same. `key` and `code` alone
// are too common in business columns (report_key, country_code) to withhold.
var withheldPhrases = []string{"private_key", "api_key", "verification_code"}

// keptHashes are digests of content rather than of a credential, and the
// organisation needs them: audit_events' chain (hash, prev_hash, migration
// 00117) is how it can prove its trail was not edited, and a signing session's
// document_hash is what the signature was over. Every other `*_hash` is a
// digest of something that authenticates. Keyed by table as well, so a module
// that names a credential digest `hash` does not inherit the audit trail's
// exemption.
var keptHashes = []string{"audit_events.hash", "audit_events.prev_hash", "esign_sign_sessions.document_hash"}

// withheldColumn reports whether a column is left out of every export.
func withheldColumn(table, name string) bool {
	name = strings.ToLower(name)
	words := strings.Split(name, "_")
	for _, word := range withheldWords {
		if slices.Contains(words, word) {
			return true
		}
	}
	wrapped := "_" + name + "_"
	for _, phrase := range withheldPhrases {
		if strings.Contains(wrapped, "_"+phrase+"_") {
			return true
		}
	}
	return words[len(words)-1] == "hash" && !slices.Contains(keptHashes, table+"."+name)
}
