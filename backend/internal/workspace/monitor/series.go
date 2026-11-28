/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package monitor

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// def is one named series: what it is called, whose reach it belongs to, and
// the two questions behind it — the figure (value, and the figure before
// where that means something) and its line (unix seconds, value) step by step.
//
// Only what the core itself knows of a workspace: its people, their actions,
// its apps, who asks to join. Counts alone — no row's content, nobody's name.
type def struct {
	label, unit [2]string // mn, en
	scope       string    // me | org
	value, line string    // SQL over scope.args(); line may be empty
	// tone reads the figure; nil is always ok.
	tone func(v float64) string
	// unmeasured is said when there is no figure (no limit set), in place of a zero.
	unmeasured [2]string
}

func (d def) read(ctx context.Context, db *pgxpool.Pool, s scope, o *Series, lang int) error {
	if err := db.QueryRow(ctx, d.value, s.args()).Scan(&o.Value, &o.Prev); err != nil {
		return err
	}
	if o.Value == nil {
		o.Note = d.unmeasured[lang]
		return nil
	}
	o.Measured, o.Tone = true, "ok"
	if d.tone != nil {
		o.Tone = d.tone(*o.Value)
	}
	if d.line == "" {
		return nil
	}
	rows, err := db.Query(ctx, d.line, s.args())
	if err != nil {
		return err
	}
	points, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (p [2]float64, err error) {
		return p, row.Scan(&p[0], &p[1])
	})
	if err != nil {
		return err
	}
	o.Lines = []Line{{Label: o.Label, Points: points}}
	return nil
}

// steps is the window cut into its steps, each named b.
const steps = `generate_series(@since::timestamptz, @until::timestamptz - @step::interval, @step::interval) b`

// events is how many of something happened in the window: the count, the
// count of the window before, and the count step by step. what is counted
// (*, or DISTINCT a column) among from's rows that where keeps, at their at.
func events(what, from, where, at string) (value, line string) {
	value = fmt.Sprintf(`SELECT count(%[1]s) FILTER (WHERE %[4]s >= @since)::float8, count(%[1]s) FILTER (WHERE %[4]s < @since)::float8
		FROM %[2]s WHERE %[3]s AND %[4]s >= @prev AND %[4]s < @until`, what, from, where, at)
	line = fmt.Sprintf(`SELECT extract(epoch FROM b)::float8,
		(SELECT count(%[1]s) FROM %[2]s WHERE %[3]s AND %[4]s >= b AND %[4]s < b + @step::interval)::float8
		FROM `+steps+` ORDER BY b`, what, from, where, at)
	return value, line
}

// standing is how many of something there are now: the count, the count there
// was when the window began, and the count as it stood at the end of each step.
func standing(from, where, since string) (value, line string) {
	value = fmt.Sprintf(`SELECT count(*)::float8, count(*) FILTER (WHERE %[3]s < @since)::float8 FROM %[1]s WHERE %[2]s`, from, where, since)
	line = fmt.Sprintf(`SELECT extract(epoch FROM b)::float8,
		(SELECT count(*) FROM %[1]s WHERE %[2]s AND %[3]s < b + @step::interval)::float8
		FROM `+steps+` ORDER BY b`, from, where, since)
	return value, line
}

func event(label, unit [2]string, scope, what, from, where, at string) def {
	d := def{label: label, unit: unit, scope: scope}
	d.value, d.line = events(what, from, where, at)
	return d
}

func stood(label, unit [2]string, scope, from, where, since string) def {
	d := def{label: label, unit: unit, scope: scope}
	d.value, d.line = standing(from, where, since)
	return d
}

const (
	audit   = `workspace.audit_events e`
	inOrg   = `e.tenant_id = @tenant::uuid`
	mine    = `e.tenant_id = @tenant::uuid AND e.user_id = @me`
	signIn  = ` AND e.action = 'auth.login_success'`
	members = `workspace.memberships m`
)

var (
	people  = [2]string{"хүн", "people"}
	times   = [2]string{"удаа", "times"}
	count   = [2]string{"", ""}
	percent = [2]string{"%", "%"}
)

// series are the names that may be asked. A dashboard of deploy/grafana names
// them in its tags (series_test.go holds the two together).
var series = map[string]def{
	// The organisation's, for its administrator.
	"members": stood([2]string{"Гишүүд", "Members"}, people, "org",
		members, `m.tenant_id = @tenant::uuid AND m.active`, `m.created_at`),
	"active_people": event([2]string{"Идэвхтэй хүн", "Active people"}, people, "org",
		`DISTINCT e.user_id`, audit, inOrg, `e.created_at`),
	"actions": event([2]string{"Үйлдэл", "Actions"}, count, "org", `*`, audit, inOrg, `e.created_at`),
	"apps": stood([2]string{"Идэвхтэй апп", "Apps in use"}, count, "org",
		`workspace.app_installations a`, `a.tenant_id = @tenant::uuid AND a.enabled`, `a.installed_at`),
	"sign_ins": event([2]string{"Нэвтрэлт", "Sign-ins"}, times, "org", `*`, audit, inOrg+signIn, `e.created_at`),
	"join_requests": {
		label: [2]string{"Хүлээж буй элсэх хүсэлт", "Join requests waiting"}, unit: count, scope: "org",
		value: `SELECT count(*)::float8, NULL::float8 FROM workspace.join_requests j
			WHERE j.tenant_id = @tenant::uuid AND j.status = 'PENDING'`,
		line: `SELECT extract(epoch FROM b)::float8,
			(SELECT count(*) FROM workspace.join_requests j WHERE j.tenant_id = @tenant::uuid
				AND j.created_at >= b AND j.created_at < b + @step::interval)::float8
			FROM ` + steps + ` ORDER BY b`,
		// Somebody waiting for an answer is the one thing here an administrator must do something about.
		tone: func(v float64) string {
			if v > 0 {
				return "warn"
			}
			return "ok"
		},
	},
	// How much of the organisation's limit of people is taken (profile's /tenant/plan); no limit, no figure.
	"seats": {
		label: [2]string{"Хэрэглэгчийн эрх", "Seats taken"}, unit: percent, scope: "org",
		value: `SELECT (SELECT round(100.0 * (SELECT count(*) FROM workspace.memberships m WHERE m.tenant_id = @tenant::uuid) / q.max_users)::float8
				FROM registry.tenant_quotas q WHERE q.tenant_id = @tenant::uuid AND q.max_users > 0), NULL::float8`,
		tone: func(v float64) string {
			switch {
			case v >= 100:
				return "bad"
			case v >= 80:
				return "warn"
			}
			return "ok"
		},
		unmeasured: [2]string{"Хязгаар тавиагүй", "No limit set"},
	},

	// One's own, in the workspace one stands in.
	"me_actions":  event([2]string{"Миний үйлдэл", "My actions"}, count, "me", `*`, audit, mine, `e.created_at`),
	"me_sign_ins": event([2]string{"Миний нэвтрэлт", "My sign-ins"}, times, "me", `*`, audit, mine+signIn, `e.created_at`),
	"me_sessions": {
		label: [2]string{"Нээлттэй сесс", "Open sessions"}, unit: count, scope: "me",
		value: `SELECT count(*)::float8, NULL::float8 FROM workspace.sessions s
			WHERE s.tenant_id = @tenant::uuid AND s.user_id = @me::uuid AND s.revoked_at IS NULL AND s.expires_at > now()`,
	},
}
