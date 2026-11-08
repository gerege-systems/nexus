package tenants

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// insertTenant writes the organisation and, when either is given, its legal
// name and registration number.
// The details are written trimmed.
func insertTenant(ctx context.Context, tx pgx.Tx, slug, name, legalName, registrationNumber string) (string, error) {
	var tenantID string
	if err := tx.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $2) RETURNING id::text`,
		slug, name).Scan(&tenantID); err != nil {
		return "", fmt.Errorf("create the organisation: %w", err)
	}
	// An upsert, not an insert: migration 00034 puts an AFTER INSERT trigger on
	// tenants that creates the profile row already, with the organisation's
	// name as its legal name. A plain insert here collides with the row the
	// database made a microsecond earlier.
	if legalName != "" || registrationNumber != "" {
		if _, err := tx.Exec(ctx,
			`INSERT INTO workspace.tenant_profiles (tenant_id, legal_name, registration_number)
			 VALUES ($1::uuid, $2, $3)
			 ON CONFLICT (tenant_id) DO UPDATE
			    SET legal_name = EXCLUDED.legal_name,
			        registration_number = EXCLUDED.registration_number`,
			tenantID, strings.TrimSpace(legalName), strings.TrimSpace(registrationNumber)); err != nil {
			return "", fmt.Errorf("write the organisation's details: %w", err)
		}
	}
	return tenantID, nil
}

// Unprovisioned reports whether this deployment has no organisation beyond the
// built-in developer organisation (migration 00194), which every deployment has
// from its first migration.
func Unprovisioned(ctx context.Context, db *pgxpool.Pool) (bool, error) {
	var exists bool
	if err := db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE NOT root)`).Scan(&exists); err != nil {
		return false, err
	}
	return !exists, nil
}
