/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package pgerr

import (
	"errors"
	"fmt"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"
)

func TestClassifiesWrappedPostgresErrors(t *testing.T) {
	unique := fmt.Errorf("create role: %w", &pgconn.PgError{Code: "23505", ConstraintName: "roles_tenant_id_code_key"})
	foreign := fmt.Errorf("assign: %w", &pgconn.PgError{Code: "23503", ConstraintName: "membership_roles_role_id_fkey"})
	other := &pgconn.PgError{Code: "42501"}

	if !IsUniqueViolation(unique) || IsUniqueViolation(foreign) || IsUniqueViolation(other) {
		t.Error("IsUniqueViolation must match 23505 and only 23505")
	}
	if !IsForeignKeyViolation(foreign) || IsForeignKeyViolation(unique) || IsForeignKeyViolation(other) {
		t.Error("IsForeignKeyViolation must match 23503 and only 23503")
	}
	if got := Constraint(unique); got != "roles_tenant_id_code_key" {
		t.Errorf("Constraint = %q", got)
	}
}

func TestNonPostgresErrorsAreNothing(t *testing.T) {
	for _, err := range []error{nil, errors.New("23505"), fmt.Errorf("wrapped: %w", errors.New("x"))} {
		if IsUniqueViolation(err) || IsForeignKeyViolation(err) || Constraint(err) != "" {
			t.Errorf("%v was classified as a PostgreSQL error", err)
		}
	}
}
