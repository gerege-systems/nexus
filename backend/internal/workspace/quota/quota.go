/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package quota answers "may this organisation have any more".
//
// It is small on purpose. The limits are set in the operator console (CP-2),
// the numbers are counted nightly by the metering job (CP-5), and this is the
// third piece: the check itself, in one place that every enforcement point
// calls rather than each of them reading the two tables their own way.
//
// Every limit's soft/hard rule is here (decide): the member count (Users,
// checked inside the joining transaction), AI calls (AICalls, behind
// auth's QuotaRail) and storage (Storage, signing's uploads). The console's
// own add-member screen keeps a copy of the member rule because the operator
// plane may not import this one.
package quota

import (
	"context"
	"errors"
	"fmt"
	"log/slog"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/usage"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ErrExceeded is a hard limit refusing.
//
// Soft limits do not produce it: they log and allow, which is the difference
// between measuring a boundary and enforcing one, and every organisation
// crosses the first before anybody decides on the second.
var ErrExceeded = errors.New("this organisation has reached its limit")

// Limit is one organisation's ceiling and where it stands against it.
type Limit struct {
	Max       int
	Used      int64
	Hard      bool
	Unlimited bool
}

// Exceeded reports whether one more would cross the line.
func (l Limit) Exceeded(adding int64) bool {
	return !l.Unlimited && l.Used+adding > int64(l.Max)
}

// Storage decides whether an organisation may keep another `adding` bytes.
//
// The number it checks against is the last measurement rather than a live sum,
// because summing every blob on the platform on every upload would make the
// check cost more than the upload. An organisation can therefore cross its
// storage limit by whatever it uploads between two nightly measurements, and
// that is the right trade: a storage quota is a commercial boundary, not a
// safety one — the disk alert is what protects the platform.
func Storage(ctx context.Context, db nexus.DB, tenantID string, adding int64) error {
	limit, err := storageLimit(ctx, db, tenantID)
	if err != nil {
		// A check that cannot run allows. Refusing every upload because a
		// quota query failed would turn a slow database into an outage for
		// organisations nowhere near their limit.
		slog.Warn("quota: could not check the storage limit", "tenant_id", tenantID, "error", err)
		return nil
	}
	// Bytes in, megabytes stored: the limit is written in megabytes because
	// that is what an operator types, and rounding up means a 1 MB limit
	// admits one file of 1 MB rather than one of 1 048 577 bytes.
	addingMB := (adding + 1048575) / 1048576
	if err := decide(limit, addingMB, "storage_mb", tenantID); err != nil {
		return fmt.Errorf("%w: %d MB of %d MB", err, limit.Used, limit.Max)
	}
	return nil
}

// storageLimit reads the ceiling and the latest measurement in one statement.
func storageLimit(ctx context.Context, db nexus.DB, tenantID string) (Limit, error) {
	var maximum int
	var enforcement string
	var used int64
	err := db.QueryRow(ctx,
		`SELECT COALESCE(q.max_storage_mb, -1), COALESCE(q.enforcement, 'soft'),
		        COALESCE((SELECT value FROM registry.usage_events u
		                   WHERE u.tenant_id = q.tenant_id AND u.metric = 'storage_mb'
		                   ORDER BY u.day DESC LIMIT 1), 0)
		   FROM registry.tenant_quotas q
		  WHERE q.tenant_id = $1::uuid`, tenantID).Scan(&maximum, &enforcement, &used)
	if errors.Is(err, pgx.ErrNoRows) {
		// No row is the ordinary case: an organisation nobody has set a limit
		// for has none.
		return Limit{Unlimited: true}, nil
	}
	if err != nil {
		return Limit{}, err
	}
	if maximum < 0 {
		return Limit{Unlimited: true}, nil
	}
	return Limit{Max: maximum, Used: used, Hard: enforcement == "hard"}, nil
}

// Users decides whether one more person may join tenantID, inside the
// transaction that adds them.
//
// The organisation's joins are serialised for the rest of tx, so two people
// arriving together cannot both read the count before either is written: the
// second waits for the first to commit and then counts it. Being inside tx,
// a failed read cannot fall open the way Storage does — the transaction is
// already aborted — so it is returned.
func Users(ctx context.Context, tx pgx.Tx, tenantID string) error {
	if _, err := tx.Exec(ctx,
		`SELECT pg_advisory_xact_lock(hashtextextended('quota:users:' || $1::text, 0))`, tenantID); err != nil {
		return fmt.Errorf("quota: take the organisation's join lock: %w", err)
	}
	var maximum int
	var enforcement string
	var current int64
	err := tx.QueryRow(ctx,
		`SELECT COALESCE(q.max_users, -1), COALESCE(q.enforcement, 'soft'),
		        (SELECT count(*) FROM workspace.memberships m WHERE m.tenant_id = $1::uuid)
		   FROM registry.tenants t
		   LEFT JOIN registry.tenant_quotas q ON q.tenant_id = t.id
		  WHERE t.id = $1::uuid`, tenantID).Scan(&maximum, &enforcement, &current)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("quota: read the user limit: %w", err)
	}
	if maximum < 0 {
		return nil
	}
	return decide(Limit{Max: maximum, Used: current, Hard: enforcement == "hard"}, 1, "users", tenantID)
}

// AICalls decides whether an organisation may make one more AI call this
// month, against the last usage collection. The Limit is returned either way
// so the refusal can say where the organisation stands.
func AICalls(ctx context.Context, db *pgxpool.Pool, tenantID string) (Limit, error) {
	var maximum int
	var enforcement string
	err := db.QueryRow(ctx,
		`SELECT COALESCE(max_ai_calls_monthly, -1), enforcement
		   FROM registry.tenant_quotas WHERE tenant_id = $1::uuid`, tenantID).Scan(&maximum, &enforcement)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && maximum < 0) {
		return Limit{Unlimited: true}, nil
	}
	if err != nil {
		return Limit{}, err
	}
	used, err := usage.MonthToDate(ctx, db, tenantID, usage.AICalls)
	if err != nil {
		return Limit{}, err
	}
	limit := Limit{Max: maximum, Used: used, Hard: enforcement == "hard"}
	return limit, decide(limit, 1, "ai_calls", tenantID)
}

// decide is the soft/hard rule every limit shares: soft logs and allows,
// hard refuses.
func decide(limit Limit, adding int64, metric, tenantID string) error {
	if !limit.Exceeded(adding) {
		return nil
	}
	if !limit.Hard {
		slog.Warn("quota: an organisation is over its limit",
			"tenant_id", tenantID, "metric", metric, "limit", limit.Max, "used", limit.Used)
		return nil
	}
	return ErrExceeded
}
