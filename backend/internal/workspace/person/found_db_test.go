/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
)

// A representative e-ID lists as ADMIN opens the organisation and runs it; a
// manager does not; and an organisation is opened once.
func TestARepresentativeFoundsTheirOrganisationOnce(t *testing.T) {
	pool := openPool(t)
	ctx := context.Background()
	store := person.New(pool)
	_, userID := seedPerson(t, pool)

	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:10]
	etsi, admin, manager := "PNOMN-"+suffix, "A"+strings.ToUpper(suffix), "M"+strings.ToUpper(suffix)
	if _, err := pool.Exec(ctx,
		`INSERT INTO registry.user_eid_identities (user_id, person_etsi) VALUES ($1::uuid, $2)`,
		userID, etsi); err != nil {
		t.Fatal(err)
	}
	asked := ""
	store.WithRepresentations(func(_ context.Context, personEtsi string) ([]person.Representation, error) {
		asked = personEtsi
		return []person.Representation{
			{Register: "NTRMN-" + admin, Name: "Founded LLC", Role: "ceo", Source: "REGISTRY", RightType: "ADMIN"},
			{Register: manager, Name: "Managed LLC", Role: "ceo", Source: "REGISTRY", RightType: "MANAGER"},
		}, nil
	})

	slug := "found-" + suffix
	id, name, err := store.Found(ctx, userID, admin, slug)
	if err != nil {
		t.Fatalf("found: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, id) })
	if asked != etsi || name != "Founded LLC" {
		t.Errorf("asked e-ID for %q, named %q", asked, name)
	}

	var register string
	var isAdmin bool
	if err := pool.QueryRow(ctx, `
		SELECT p.registration_number,
		       EXISTS (SELECT 1 FROM workspace.memberships m
		                 JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		                 JOIN workspace.roles r ON r.id = mr.role_id
		                WHERE m.tenant_id = p.tenant_id AND m.user_id = $2::uuid AND r.code = 'admin')
		  FROM workspace.tenant_profiles p WHERE p.tenant_id = $1::uuid`, id, userID).Scan(&register, &isAdmin); err != nil {
		t.Fatal(err)
	}
	if register != admin || isAdmin {
		t.Errorf("register %q, founder is admin: %v; the founder is root and names the admins", register, isAdmin)
	}
	var roots []string
	rows, err := pool.Query(ctx, `
		SELECT m.user_id::text FROM workspace.memberships m
		  JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		  JOIN workspace.roles r ON r.id = mr.role_id AND r.is_system
		 WHERE m.tenant_id = $1::uuid AND r.code = 'root'`, id)
	if err != nil {
		t.Fatal(err)
	}
	for rows.Next() {
		var u string
		if err := rows.Scan(&u); err != nil {
			t.Fatal(err)
		}
		roots = append(roots, u)
	}
	if len(roots) != 1 || roots[0] != userID {
		t.Errorf("the organisation's root is %v, want only the founder %s", roots, userID)
	}

	reps, err := store.MyRepresentations(ctx, userID)
	if err != nil {
		t.Fatal(err)
	}
	if !reps[0].Registered || reps[0].WorkspaceID != id || reps[0].CanFound {
		t.Errorf("after founding: registered %v, workspace %q, can found %v", reps[0].Registered, reps[0].WorkspaceID, reps[0].CanFound)
	}
	if reps[1].Registered || reps[1].CanFound {
		t.Errorf("the manager's organisation: registered %v, can found %v", reps[1].Registered, reps[1].CanFound)
	}

	// A second representative of the same organisation sees it registered,
	// without its workspace, and cannot open it again.
	_, colleague := seedPerson(t, pool)
	if _, err := pool.Exec(ctx,
		`INSERT INTO registry.user_eid_identities (user_id, person_etsi) VALUES ($1::uuid, $2)`,
		colleague, etsi+"-2"); err != nil {
		t.Fatal(err)
	}
	theirs, err := store.MyRepresentations(ctx, colleague)
	if err != nil {
		t.Fatal(err)
	}
	if !theirs[0].Registered || theirs[0].WorkspaceID != "" || theirs[0].CanFound {
		t.Errorf("a colleague sees registered %v, workspace %q, can found %v", theirs[0].Registered, theirs[0].WorkspaceID, theirs[0].CanFound)
	}
	if _, _, err := store.Found(ctx, colleague, admin, "colleague-"+suffix); !errors.Is(err, person.ErrRegisterTaken) {
		t.Errorf("a colleague founding again: %v, want ErrRegisterTaken", err)
	}

	for _, c := range []struct {
		register, slug string
		want           error
	}{
		{manager, "managed-" + suffix, person.ErrNotRepresentative},
		{"X" + suffix, "other-" + suffix, person.ErrNotRepresentative},
		{admin, "again-" + suffix, person.ErrRegisterTaken},
		{admin, "Bad Slug", person.ErrBadSlug},
	} {
		if _, _, err := store.Found(ctx, userID, c.register, c.slug); !errors.Is(err, c.want) {
			t.Errorf("found %s as %s: got %v, want %v", c.register, c.slug, err, c.want)
		}
	}
}
