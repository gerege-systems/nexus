/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall

import (
	"context"
	"errors"
	"strings"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// PersonIdentities is nexus.PersonOf for a person app: the registration number
// and the names e-ID sent when it linked the caller's account.
//
// The read goes through registry.own_eid_identity (00134), which answers only
// for the person the connection is bound to; reg_number is not readable on the
// tenant role otherwise.
func PersonIdentities(db *pgxpool.Pool) nexus.PersonIdentities { return personIdentities{db} }

type personIdentities struct{ db *pgxpool.Pool }

func (p personIdentities) PersonOf(ctx context.Context) (nexus.PersonIdentity, error) {
	claims, err := nexus.UserFromContext(ctx)
	if err != nil {
		return nexus.PersonIdentity{}, err
	}
	var reg, given, surname string
	err = p.db.QueryRow(ctx,
		`SELECT COALESCE(reg_number, ''), COALESCE(given_name, ''), COALESCE(surname, '')
		   FROM registry.own_eid_identity($1::uuid)`, claims.UserID).Scan(&reg, &given, &surname)
	if errors.Is(err, pgx.ErrNoRows) {
		return nexus.PersonIdentity{}, nexus.ErrNoEID
	}
	if err != nil {
		return nexus.PersonIdentity{}, err
	}
	reg = strings.ToUpper(strings.TrimSpace(reg))
	if reg == "" {
		return nexus.PersonIdentity{}, nexus.ErrNoEID
	}
	return nexus.PersonIdentity{UserID: claims.UserID, RegNumber: reg,
		GivenName: strings.TrimSpace(given), Surname: strings.TrimSpace(surname)}, nil
}
