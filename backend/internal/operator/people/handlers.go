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
	"strconv"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Service is this screen. The console core it holds decides who is asking and
// records what they did; every screen holds the same one.
type Service struct {
	op *operator.Console
	db *pgxpool.Pool
	// preRegister files a person by register number on the workspace plane
	// (pkg/host). Nil: the console cannot create people.
	preRegister func(ctx context.Context, regNumber, name, email string) (string, bool, error)
}

// New builds it. It performs no I/O.
func New(op *operator.Console, db *pgxpool.Pool,
	preRegister func(ctx context.Context, regNumber, name, email string) (userID string, existed bool, err error),
) *Service {
	return &Service{op: op, db: db, preRegister: preRegister}
}

func (s *Service) handleList(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	var roster Roster
	var err error
	// Either form: ?cursor= from a previous page's next_cursor, or the ?offset=
	// the console sends today. A cursor wins when both are present.
	if cursor := query.Get("cursor"); cursor != "" {
		roster, err = s.ListAfter(r.Context(), query.Get("q"), query.Get("filter"), cursor)
	} else {
		offset, _ := strconv.Atoi(query.Get("offset"))
		roster, err = s.List(r.Context(), query.Get("q"), query.Get("filter"), offset)
	}
	if errors.Is(err, ErrBadCursor) {
		httpx.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	if err != nil {
		operator.Fail(w, err, "could not read the people")
		return
	}
	httpx.JSON(w, http.StatusOK, roster)
}

func (s *Service) handleRead(w http.ResponseWriter, r *http.Request) {
	detail, err := s.Read(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		operator.Fail(w, err, "could not read the person")
		return
	}
	httpx.JSON(w, http.StatusOK, detail)
}

// Routes are this screen's. Both are reads of personal data — names,
// addresses, which organisations somebody belongs to — so both ask for the
// capability that already draws that line: support.act, which the support,
// operator and superadmin roles hold and the read-only roles do not.
func (s *Service) Routes(r chi.Router) {
	r.With(s.op.RequireCapability(operator.CapSupport)).Get("/people/roster", s.handleList)
	r.With(s.op.RequireCapability(operator.CapSupport)).Get("/people/{id}", s.handleRead)
	// Naming somebody an organisation's admin is what creating an
	// organisation already allows, so creating that somebody asks the same.
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).Post("/people", s.handleCreate)
	// The same, with the person in front of the screen: they scan the
	// console's eID QR code with their own phone (handleEID).
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).Post("/people/eid", s.handleEID)
}
