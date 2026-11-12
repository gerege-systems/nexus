/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package memory is the assistant's memory of a workspace: what happened in it, rebuilt
// from the records by a periodic job (Start) and never on the request path, so no action
// waits for it. A workspace reads only its own rows, and a member who is not its
// administrator only their own activity among them (Search takes a Reader); the
// copilot lets the model read them only when the workspace answers through its own
// Token Hub (workspace/ai).
//
// Kinds:
//   - activity: one passage per day and person — the audit trail of the workspace.
//   - document: a signed PDF (file, who signed, when, the note).
//   - file: a file delivered to a connected Drive or Dropbox.
package memory

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"slices"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ai/knowledge"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

const (
	// Interval is how often the memory is brought up to date.
	Interval = 30 * time.Minute
	// backfill is how far back a first run reaches, and what is kept.
	backfill = 90 * 24 * time.Hour
	// searched bounds the rows one search ranks: the newest of the workspace.
	searched   = 3000
	maxContent = 19000
)

var zone = func() *time.Location {
	if z, err := time.LoadLocation("Asia/Ulaanbaatar"); err == nil {
		return z
	}
	return time.FixedZone("UTC+8", 8*3600)
}()

// Start refreshes every workspace's memory now and every Interval until ctx ends.
func Start(ctx context.Context, db nexus.DB) {
	async.Every(ctx, "ai-memory", Interval, func(ctx context.Context) error {
		c, cancel := context.WithTimeout(ctx, 5*time.Minute)
		defer cancel()
		err := Refresh(c, db, time.Now())
		if err != nil {
			slog.Warn("ai memory: could not refresh", "error", err)
		}
		return err
	}, async.RunFirst())
}

// Refresh writes what happened since the last refresh (from a day before it, so the
// open day is rewritten whole) and drops what is older than the backfill.
func Refresh(ctx context.Context, db nexus.DB, now time.Time) error {
	since := now.Add(-backfill)
	var last *time.Time
	if err := db.QueryRow(ctx, `SELECT max(occurred_at) FROM workspace.ai_memory`).Scan(&last); err != nil {
		return err
	}
	if last != nil && last.After(since) {
		since = last.Add(-24 * time.Hour)
	}
	for _, step := range []func(context.Context, nexus.DB, time.Time) error{activity, documents, files} {
		if err := step(ctx, db, since); err != nil {
			return err
		}
	}
	_, err := db.Exec(ctx, `DELETE FROM workspace.ai_memory WHERE occurred_at < $1`, now.Add(-backfill))
	return err
}

func upsert(ctx context.Context, db nexus.DB, tenant, kind, ref, title, content string, at time.Time) error {
	if r := []rune(content); len(r) > maxContent {
		content = string(r[:maxContent])
	}
	_, err := db.Exec(ctx, `INSERT INTO workspace.ai_memory (tenant_id, kind, ref, title, content, occurred_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (tenant_id, kind, ref) DO UPDATE
		   SET title = EXCLUDED.title, content = EXCLUDED.content, occurred_at = EXCLUDED.occurred_at, updated_at = now()`,
		tenant, kind, ref, title, content, at)
	return err
}

// activity is the audit trail as one passage per workspace, day and person.
func activity(ctx context.Context, db nexus.DB, since time.Time) error {
	rows, err := db.Query(ctx, `SELECT e.tenant_id::text, coalesce(e.user_id, ''), coalesce(u.name, ''),
		       e.action, e.resource, e.details, e.created_at
		  FROM workspace.audit_events e
		  LEFT JOIN registry.users u ON u.id::text = e.user_id
		 WHERE e.tenant_id IS NOT NULL AND e.created_at >= date_trunc('day', $1::timestamptz)
		 ORDER BY e.created_at`, since)
	if err != nil {
		return err
	}
	type day struct {
		tenant, user, name, date string
		lines                    []string
		at                       time.Time
	}
	days := map[string]*day{}
	var order []string
	for rows.Next() {
		var tenant, user, name, action, resource string
		var details []byte
		var at time.Time
		if err := rows.Scan(&tenant, &user, &name, &action, &resource, &details, &at); err != nil {
			rows.Close()
			return err
		}
		local := at.In(zone)
		key := tenant + "|" + user + "|" + local.Format("2006-01-02")
		d, ok := days[key]
		if !ok {
			d = &day{tenant: tenant, user: user, name: name, date: local.Format("2006-01-02")}
			days[key] = d
			order = append(order, key)
		}
		d.lines = append(d.lines, fmt.Sprintf("%s %s (%s)%s", local.Format("15:04"), action, resource, facts(details)))
		d.at = at
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return err
	}
	for _, key := range order {
		d := days[key]
		who := d.name
		if who == "" {
			who = "систем"
		}
		title := "Үйл ажиллагаа · " + d.date + " · " + who
		if err := upsert(ctx, db, d.tenant, "activity", d.date+"|"+d.user, title, strings.Join(d.lines, "\n"), d.at); err != nil {
			return err
		}
	}
	return nil
}

// facts are an audit event's details a person would name — never IDs, hashes or secrets.
func facts(raw []byte) string {
	var m map[string]any
	if json.Unmarshal(raw, &m) != nil || len(m) == 0 {
		return ""
	}
	var keys []string
	for k := range m {
		l := strings.ToLower(k)
		if l == "id" || strings.HasSuffix(l, "_id") || strings.Contains(l, "hash") || strings.Contains(l, "secret") ||
			strings.Contains(l, "token") || strings.Contains(l, "password") || strings.Contains(l, "key") {
			continue
		}
		keys = append(keys, k)
	}
	slices.Sort(keys)
	var parts []string
	for _, k := range keys {
		switch v := m[k].(type) {
		case string, float64, bool:
			s := fmt.Sprint(v)
			if s != "" && len([]rune(s)) <= 120 {
				parts = append(parts, k+": "+s)
			}
		}
	}
	if len(parts) == 0 {
		return ""
	}
	return " — " + strings.Join(parts, ", ")
}

// documents are the workspace's signed PDFs.
func documents(ctx context.Context, db nexus.DB, since time.Time) error {
	rows, err := db.Query(ctx, `SELECT tenant_id::text, id::text, file_name, coalesce(signer_name, ''), coalesce(on_behalf_of_name, ''), note, completed_at
		  FROM workspace.esign_sign_sessions
		 WHERE state = 'completed' AND completed_at >= $1 ORDER BY completed_at`, since)
	if err != nil {
		return err
	}
	type doc struct {
		tenant, id, title, content string
		at                         time.Time
	}
	var docs []doc
	for rows.Next() {
		var tenant, id, file, signer, onBehalf, note string
		var at time.Time
		if err := rows.Scan(&tenant, &id, &file, &signer, &onBehalf, &note, &at); err != nil {
			rows.Close()
			return err
		}
		content := fmt.Sprintf("Баримт: %s\nГарын үсэг зурсан: %s\nОгноо: %s", file, signer, at.In(zone).Format("2006-01-02 15:04"))
		if onBehalf != "" {
			content += "\nНэрийн өмнөөс: " + onBehalf
		}
		if note != "" {
			content += "\nТайлбар: " + note
		}
		docs = append(docs, doc{tenant, id, "Гарын үсэг зурсан баримт · " + file, content, at})
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return err
	}
	for _, d := range docs {
		if err := upsert(ctx, db, d.tenant, "document", d.id, d.title, d.content, d.at); err != nil {
			return err
		}
	}
	return nil
}

// files are what was delivered to a connected Drive or Dropbox.
func files(ctx context.Context, db nexus.DB, since time.Time) error {
	rows, err := db.Query(ctx, `SELECT d.tenant_id::text, d.id::text, i.provider, d.kind, d.reference, d.outcome, d.created_at
		  FROM workspace.integration_deliveries d
		  JOIN workspace.integrations i ON i.id = d.integration_id
		 WHERE d.created_at >= $1 ORDER BY d.created_at`, since)
	if err != nil {
		return err
	}
	type file struct {
		tenant, id, title, content string
		at                         time.Time
	}
	var out []file
	for rows.Next() {
		var tenant, id, provider, kind, ref, outcome string
		var at time.Time
		if err := rows.Scan(&tenant, &id, &provider, &kind, &ref, &outcome, &at); err != nil {
			rows.Close()
			return err
		}
		content := fmt.Sprintf("Файл: %s\nХаана: %s (%s)\nҮр дүн: %s\nОгноо: %s", ref, provider, kind, outcome, at.In(zone).Format("2006-01-02 15:04"))
		out = append(out, file{tenant, id, "Хадгалсан файл · " + ref, content, at})
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return err
	}
	for _, f := range out {
		if err := upsert(ctx, db, f.tenant, "file", f.id, f.title, f.content, f.at); err != nil {
			return err
		}
	}
	return nil
}

// Reader is who searches the memory: a person in a workspace.
//
// The workspace's signed documents and saved files are its members' (the organisation's
// library shows them to every member), but its activity is the audit trail, which the
// organisation's dashboard shows an administrator only (profile.TenantDashboard). So a
// member who is not one reads their own day of activity and nobody else's.
type Reader struct {
	TenantID string
	UserID   string
	// Admin is an administrator of TenantID itself.
	Admin bool
}

// Search returns the n passages the reader may see that best match the query, best first.
// Only the reader's workspace's rows are read; see Reader for which of them.
func Search(ctx context.Context, db nexus.DB, reader Reader, query string, n int) ([]knowledge.Chunk, error) {
	if reader.TenantID == "" || reader.UserID == "" {
		return nil, nil
	}
	// An activity row's ref is "<date>|<user id>" (activity), so its person is the part
	// after the bar.
	rows, err := db.Query(ctx, `SELECT title, content, kind FROM workspace.ai_memory
		 WHERE tenant_id = $1::uuid
		   AND ($3::boolean OR kind <> 'activity' OR split_part(ref, '|', 2) = $4::text)
		 ORDER BY occurred_at DESC LIMIT $2`, reader.TenantID, searched, reader.Admin, reader.UserID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var all []knowledge.Chunk
	for rows.Next() {
		var c knowledge.Chunk
		if err := rows.Scan(&c.Title, &c.Content, &c.Source); err != nil {
			return nil, err
		}
		all = append(all, c)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return knowledge.Rank(all, query, n), nil
}
