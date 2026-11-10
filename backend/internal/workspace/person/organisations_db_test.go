/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * nexus.Organisations: which organisations an app may offer to write to.
 */

package person_test

import (
	"context"
	"errors"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

func setTenant(t *testing.T, pool *pgxpool.Pool, id, set string) {
	t.Helper()
	if _, err := pool.Exec(context.Background(), `UPDATE registry.tenants SET `+set+` WHERE id = $1::uuid`, id); err != nil {
		t.Fatal(err)
	}
}

// Only an organisation a citizen could ask to join is findable; everything the
// directory hides stays hidden here, and a person's home is never one.
func TestFindListsOnlyOpenOrganisations(t *testing.T) {
	pool := openPool(t)
	orgs := person.AsOrganisations(person.New(pool))
	ctx := context.Background()

	openID, openSlug := openOrganisation(t, pool)
	got, err := orgs.Find(ctx, openSlug)
	if err != nil || got.ID != openID || got.Slug != openSlug {
		t.Fatalf("Find(open) = %+v, %v", got, err)
	}

	hidden := map[string]string{
		"closed":    "join_policy = 'closed'",
		"suspended": "suspended_at = now()",
		"deleting":  "deletion_scheduled_at = now()",
	}
	for name, set := range hidden {
		id, slug := openOrganisation(t, pool)
		setTenant(t, pool, id, set)
		if _, err := orgs.Find(ctx, slug); !errors.Is(err, nexus.ErrListedOrganisationNotFound) {
			t.Errorf("%s organisation: Find err = %v, want ErrListedOrganisationNotFound", name, err)
		}
		if _, err := orgs.ByID(ctx, id); !errors.Is(err, nexus.ErrListedOrganisationNotFound) {
			t.Errorf("%s organisation: ByID err = %v, want ErrListedOrganisationNotFound", name, err)
		}
	}

	// A sandbox can only be born one (a trigger forbids flipping the flag).
	var sbID, sbSlug string
	if err := pool.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name, sandbox) VALUES ('sb-'||substr(md5(random()::text),1,10), 'Sandbox', true)
		RETURNING id::text, slug`).Scan(&sbID, &sbSlug); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(ctx, `DELETE FROM registry.tenants WHERE id=$1::uuid`, sbID) })
	if _, err := orgs.Find(ctx, sbSlug); !errors.Is(err, nexus.ErrListedOrganisationNotFound) {
		t.Errorf("a sandbox: Find err = %v", err)
	}

	_, userID := seedPerson(t, pool)
	var homeID, homeSlug string
	if err := pool.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name, kind, owner_user_id)
		VALUES ('home-'||replace($1,'-',''), 'Home', 'personal', $1::uuid) RETURNING id::text, slug`, userID).Scan(&homeID, &homeSlug); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(ctx, `DELETE FROM registry.tenants WHERE id=$1::uuid`, homeID) })
	if _, err := orgs.Find(ctx, homeSlug); !errors.Is(err, nexus.ErrListedOrganisationNotFound) {
		t.Errorf("a home: Find err = %v", err)
	}
}

func TestSearchMatchesNameAndSlug(t *testing.T) {
	pool := openPool(t)
	orgs := person.AsOrganisations(person.New(pool))
	ctx := context.Background()

	_, a := openOrganisation(t, pool) // name = slug
	_, b := openOrganisation(t, pool)
	closedID, closed := openOrganisation(t, pool)
	setTenant(t, pool, closedID, "join_policy = 'closed'")

	got, err := orgs.Search(ctx, a, 10)
	if err != nil || len(got) != 1 || got[0].Slug != a {
		t.Fatalf("Search(slug) = %+v, %v", got, err)
	}
	if got, _ := orgs.Search(ctx, closed, 10); len(got) != 0 {
		t.Errorf("Search found a closed organisation: %+v", got)
	}
	setTenant(t, pool, closedID, "name = 'Zzz Nameonly'")
	// name match: rename one open organisation.
	var id string
	_ = pool.QueryRow(ctx, `SELECT id::text FROM registry.tenants WHERE slug=$1`, b).Scan(&id)
	setTenant(t, pool, id, "name = 'Qwxy Uniquename'")
	if got, _ := orgs.Search(ctx, "uniquename", 10); len(got) != 1 || got[0].Slug != b {
		t.Errorf("Search(name) = %+v", got)
	}

	// limit is clamped to 1..50: 0 and -1 mean the default, never "everything".
	for _, limit := range []int{0, -1, 1000} {
		got, err := orgs.Search(ctx, "", limit)
		if err != nil || len(got) == 0 || len(got) > 50 {
			t.Errorf("Search(limit %d) = %d rows, %v", limit, len(got), err)
		}
	}
	if got, _ := orgs.Search(ctx, "", 1); len(got) != 1 {
		t.Errorf("limit 1 returned %d", len(got))
	}
}

func TestByID(t *testing.T) {
	pool := openPool(t)
	orgs := person.AsOrganisations(person.New(pool))
	id, slug := openOrganisation(t, pool)
	got, err := orgs.ByID(context.Background(), id)
	if err != nil || got.Slug != slug || got.ID != id {
		t.Fatalf("ByID = %+v, %v", got, err)
	}
	if _, err := orgs.ByID(context.Background(), "not-a-uuid"); !errors.Is(err, nexus.ErrListedOrganisationNotFound) {
		t.Errorf("a bad id: err = %v", err)
	}
}
