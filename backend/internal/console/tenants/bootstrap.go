package tenants

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/pgerr"
)

// slugConstraint is the unique constraint on registry.tenants.slug (baseline).
const slugConstraint = "tenants_slug_key"

// insertTenant writes the organisation and, when either is given, its legal
// name and registration number.
// The details are written trimmed.
//
// A slug another organisation holds is ErrSlugTaken, decided by the unique
// constraint: the check CreateTenant makes first is a fast path that two
// requests arriving together both pass. The constraint is named because the
// insert fires triggers that write other tables (roles, the profile), and a
// collision there is not a taken slug.
func insertTenant(ctx context.Context, tx pgx.Tx, slug, name, legalName, registrationNumber string) (string, error) {
	var tenantID string
	if err := tx.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $2) RETURNING id::text`,
		slug, name).Scan(&tenantID); err != nil {
		if pgerr.IsUniqueViolation(err) && pgerr.Constraint(err) == slugConstraint {
			return "", ErrSlugTaken
		}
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
// built-in developer organisation (migration 00195), which every deployment has
// from its first migration.
func Unprovisioned(ctx context.Context, db *pgxpool.Pool) (bool, error) {
	var exists bool
	if err := db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE NOT root)`).Scan(&exists); err != nil {
		return false, err
	}
	return !exists, nil
}

// ErrNoRootTenant is a deployment without the developer organisation (migration 00195).
var ErrNoRootTenant = errors.New("this deployment has no developer organisation")

// GrantRootAdmin makes a person an administrator of the developer organisation:
// its member, holding its admin role. It is how the setup wizard names the
// first admin from the e-ID they just approved. Repeating it changes nothing.
func GrantRootAdmin(ctx context.Context, db *pgxpool.Pool, userID string) error {
	tx, err := db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var tenantID string
	if err := tx.QueryRow(ctx, `SELECT id::text FROM registry.tenants WHERE root`).Scan(&tenantID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNoRootTenant
		}
		return fmt.Errorf("find the developer organisation: %w", err)
	}
	membershipID, err := insertOrSelect(ctx, tx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)
		 ON CONFLICT (tenant_id, user_id) DO NOTHING RETURNING id::text`,
		`SELECT id::text FROM workspace.memberships WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
		[]any{tenantID, userID}, []any{tenantID, userID})
	if err != nil {
		return fmt.Errorf("add the administrator to the organisation: %w", err)
	}
	roleID, err := insertOrSelect(ctx, tx,
		`INSERT INTO workspace.roles (tenant_id, code, name) VALUES ($1::uuid, 'admin', 'Tenant Admin')
		 ON CONFLICT (tenant_id, code) DO NOTHING RETURNING id::text`,
		`SELECT id::text FROM workspace.roles WHERE tenant_id = $1::uuid AND code = 'admin'`,
		[]any{tenantID}, []any{tenantID})
	if err != nil {
		return fmt.Errorf("find the administrator role: %w", err)
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES ($1::uuid, $2::uuid)
		 ON CONFLICT DO NOTHING`, membershipID, roleID); err != nil {
		return fmt.Errorf("grant the administrator role: %w", err)
	}
	return tx.Commit(ctx)
}
