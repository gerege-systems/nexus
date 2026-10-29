/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The three things every console screen does with a request.
 *
 * They were in one handlers.go while every screen was in one package. Each
 * screen is its own package now and all of them read a bounded JSON body, take
 * a reason for the audit trail, and turn a refusal into an answer — so this is
 * the console's shared vocabulary rather than any one screen's.
 *
 * Fail answers for the refusals this package owns and for everything it does
 * not recognise. A screen with sentinels of its own passes them as a table of
 * Refuse entries, checked first and in order, which is how each screen states
 * its own refusals instead of every screen appearing in one list.
 */

package operator

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
)

// Reasoned is the body every write on this console carries. A reason is not
// optional and not defaulted: Do refuses without one, so a handler that forgot
// to read it fails on the first attempt rather than filling the audit trail
// with empty strings.
type Reasoned struct {
	Reason string `json:"reason"`
}

// MaxWriteBody bounds a console write. Generous for a form, small enough that
// nothing here is a way to make the process allocate.
const MaxWriteBody = 32 << 10

// Decode reads a JSON body, bounded. Returns false having already answered.
func Decode(w http.ResponseWriter, r *http.Request, into any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, MaxWriteBody)
	if err := json.NewDecoder(r.Body).Decode(into); err != nil {
		httpx.Error(w, http.StatusBadRequest, "the request body could not be read")
		return false
	}
	return true
}

// Act is a write whose body is nothing but its reason: the route parameter
// named param, the reason, one call, and {"status": answer} on success. Most
// of the console's buttons are exactly this, and each used to be its own
// twelve-line handler.
func Act(param, doing, answer string, act func(ctx context.Context, sess Session, id, reason string) error, own ...Refuse) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sess, _ := SessionFrom(r.Context())
		var body Reasoned
		if !Decode(w, r, &body) {
			return
		}
		if err := act(r.Context(), sess, chi.URLParam(r, param), body.Reason); err != nil {
			Fail(w, err, doing, own...)
			return
		}
		httpx.JSON(w, http.StatusOK, map[string]string{"status": answer})
	}
}

// Refuse is one of a screen's own sentinels and the status it answers with.
type Refuse struct {
	Err    error
	Status int
	// Logged answers with Err's own text rather than the wrapped error's, and
	// logs the full error: for sentinels wrapping detail the operator should
	// not see, such as an upstream's response.
	Logged bool
}

// sharedRefusals are the console's own sentinels, whose text is written for
// the operator and never a database error's.
var sharedRefusals = []Refuse{
	{Err: ErrTenantNotFound, Status: http.StatusNotFound},
	// Refusals the operator can act on, in words they can act on.
	{Err: ErrNotAMember, Status: http.StatusBadRequest},
	{Err: ErrTenantSuspended, Status: http.StatusBadRequest},
}

// Refused is a refusal written for the operator, carrying its own status: a
// validation a screen makes in words, rather than a sentinel it declares.
type Refused struct {
	Status int
	Msg    string
}

func (e *Refused) Error() string { return e.Msg }

// Invalid is a request the operator can correct (400).
func Invalid(format string, args ...any) error {
	return &Refused{Status: http.StatusBadRequest, Msg: fmt.Sprintf(format, args...)}
}

// NotFound is something that is not there (404).
func NotFound(msg string) error { return &Refused{Status: http.StatusNotFound, Msg: msg} }

// Conflict is a request the current state refuses (409).
func Conflict(msg string) error { return &Refused{Status: http.StatusConflict, Msg: msg} }

func matchRefusal(err error, own []Refuse) (Refuse, bool) {
	var refused *Refused
	if errors.As(err, &refused) {
		return Refuse{Err: refused, Status: refused.Status}, true
	}
	for _, table := range [][]Refuse{own, sharedRefusals} {
		for _, r := range table {
			if errors.Is(err, r.Err) {
				return r, true
			}
		}
	}
	return Refuse{}, false
}

// Fail answers err: a screen's own refusals first, in order, then the
// console's shared ones, else a logged 500.
func Fail(w http.ResponseWriter, err error, doing string, own ...Refuse) {
	if r, ok := matchRefusal(err, own); ok {
		msg := err.Error()
		var refused *Refused
		if errors.As(err, &refused) {
			msg = refused.Msg
		}
		if r.Logged {
			slog.Warn("control plane: "+doing, "error", err)
			msg = r.Err.Error()
		}
		httpx.Error(w, r.Status, msg)
		return
	}
	// Anything else is logged in full and answered vaguely: an error from
	// PostgreSQL describes the schema, and the console is not the place to
	// publish it.
	slog.Error("control plane: "+doing, "error", err)
	httpx.Error(w, http.StatusInternalServerError, GenericFailure)
}

// GenericFailure is what the console says about an error it does not
// recognise. Named so the places that report an error without an HTTP status
// of their own — a row of a bulk run — say the same thing Fail does.
const GenericFailure = "that could not be completed"

// Refusal reports whether err is one of a screen's own refusals or the
// console's shared ones, and the status it answers with.
func Refusal(err error, own ...Refuse) (int, bool) {
	r, ok := matchRefusal(err, own)
	return r.Status, ok
}
