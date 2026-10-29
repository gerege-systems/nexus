/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package people

import (
	"context"
	"errors"
	"net/http"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Creating a person from the console: filed by register number before they
// have signed in, so an organisation's first admin can be named on a fresh
// install whose site is still closed (issue #166). The workspace plane writes
// the rows (auth.PreRegisterEIDPerson); this screen decides who may ask and
// records that they did.

// The refusals the person who asked can act on. pkg/host translates the
// workspace plane's into these.
var (
	ErrInvalidRegNumber = errors.New("a register number is two Cyrillic letters and eight digits")
	ErrNameRequired     = errors.New("a name is required")
	ErrInvalidEmail     = errors.New("that is not an e-mail address")
	ErrEmailTaken       = errors.New("that e-mail address belongs to another account")
	ErrCannotCreate     = errors.New("this deployment cannot create people from the console")
)

// Created is a person the console created, or found already filed under the
// register number.
type Created struct {
	UserID  string `json:"user_id"`
	Existed bool   `json:"existed"`
}

// Create files a person by register number.
func (s *Service) Create(ctx context.Context, sess operator.Session, regNumber, name, email string) (Created, error) {
	if s.preRegister == nil {
		return Created{}, ErrCannotCreate
	}
	userID, existed, err := s.preRegister(ctx, regNumber, name, email)
	if err != nil {
		return Created{}, err
	}
	// The register number is not in the trail: an auditor reads who was
	// created and by whom, not a citizen's identifier.
	action := "person.create"
	if existed {
		action = "person.create.existing"
	}
	if err := s.op.Record(ctx, sess, operator.Change{
		Action: action, TargetType: "user", TargetID: userID,
		After: map[string]any{"name": name, "with_email": email != ""},
	}, nil); err != nil {
		return Created{}, err
	}
	return Created{UserID: userID, Existed: existed}, nil
}

func (s *Service) handleCreate(w http.ResponseWriter, r *http.Request) {
	sess, ok := operator.SessionFrom(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var body struct {
		RegNumber string `json:"reg_number"`
		Name      string `json:"name"`
		Email     string `json:"email"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	created, err := s.Create(r.Context(), sess, body.RegNumber, body.Name, body.Email)
	switch {
	case errors.Is(err, ErrInvalidRegNumber), errors.Is(err, ErrNameRequired),
		errors.Is(err, ErrInvalidEmail), errors.Is(err, ErrCannotCreate):
		httpx.Error(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, ErrEmailTaken):
		httpx.Error(w, http.StatusConflict, err.Error())
	case err != nil:
		operator.Fail(w, err, "could not create the person")
	default:
		httpx.JSON(w, http.StatusOK, created)
	}
}

// handleEID files the person who just approved an eID session started on
// this console's screen (operator.HandleEIDStart, the same door as signing
// in): an organisation's first admin, proven by their own eID rather than
// typed by register number. Until they approve it answers the session's state,
// as the sign-in finish does, so the eID widget polls it the same way.
func (s *Service) handleEID(w http.ResponseWriter, r *http.Request) {
	sess, ok := operator.SessionFrom(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	result, ok := s.op.ProveEID(w, r)
	if !ok {
		return
	}
	if result.Provision == nil {
		httpx.Error(w, http.StatusBadRequest, ErrCannotCreate.Error())
		return
	}
	userID, err := result.Provision(r.Context())
	if err != nil {
		operator.Fail(w, err, "could not create the person")
		return
	}
	if err := s.op.Record(r.Context(), sess, operator.Change{
		Action: "person.create.eid", TargetType: "user", TargetID: userID,
		After: map[string]any{"name": result.Name},
	}, nil); err != nil {
		operator.Fail(w, err, "could not create the person")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{
		"state": "COMPLETE", "user_id": userID, "name": result.Name, "reg_number": result.RegNumber,
	})
}
