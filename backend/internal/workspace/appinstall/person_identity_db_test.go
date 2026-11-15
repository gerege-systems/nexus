/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall_test

import (
	"context"
	"errors"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/appinstall"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/google/uuid"
)

// PersonOf answers for the person the request is bound to, from the identity
// e-ID linked, on the connection personGate leaves: the tenant role, no tenant.
func TestPersonOf(t *testing.T) {
	pool := guardedPool(t)
	ctx := context.Background()
	seed := func(reg string) string {
		var id string
		if err := pool.QueryRow(ctx,
			`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Иргэн') RETURNING id::text`,
			"person-of-"+uuid.NewString()+"@example.mn").Scan(&id); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, id) })
		if reg != "" {
			if _, err := pool.Exec(ctx,
				`INSERT INTO registry.user_eid_identities (user_id, reg_number, person_etsi, given_name, surname) VALUES ($1, $2, $3, ' Бат ', 'Дорж')`,
				id, reg, "PNOMN-"+uuid.NewString()); err != nil {
				t.Fatal(err)
			}
		}
		return id
	}
	citizen, password := seed(" уб99010101 "), seed("")
	people := appinstall.PersonIdentities(pool)

	got, err := people.PersonOf(personCtx(citizen))
	if err != nil || got != (nexus.PersonIdentity{UserID: citizen, RegNumber: "УБ99010101", GivenName: "Бат", Surname: "Дорж"}) {
		t.Fatalf("e-ID person: %+v %v", got, err)
	}
	if _, err := people.PersonOf(personCtx(password)); !errors.Is(err, nexus.ErrNoEID) {
		t.Fatalf("password account: %v, want ErrNoEID", err)
	}
	if _, err := people.PersonOf(ctx); !errors.Is(err, nexus.ErrUnauthenticated) {
		t.Fatalf("nobody signed in: %v", err)
	}
}
