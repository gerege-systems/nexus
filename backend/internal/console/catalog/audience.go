/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"context"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	appcatalog "github.com/gerege-systems/nexus/backend/internal/platform/catalog"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

// Who may use an app (registry.app_audience, migration 00174): everyone, or
// only the organisations and people an operator lists. The tenant plane
// enforces it everywhere an app is offered, installed, opened or drawn in a
// menu (internal/workspace/appinstall/audience.go).

// Member is an organisation or a person an app is open to.
type Member struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email,omitempty"`
}

// Audience is who one app is open to. Restricted false is everyone, and the
// two lists are empty. Core is everyone's and installed for everyone
// (registry.core_apps, migration 00196): never restricted.
type Audience struct {
	AppID         string   `json:"app_id"`
	Core          bool     `json:"core"`
	Restricted    bool     `json:"restricted"`
	Organisations []Member `json:"organisations"`
	People        []Member `json:"people"`
}

// readAudience is one app's audience; every list is non-nil for the screen.
func readAudience(ctx context.Context, q interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
	QueryRow(context.Context, string, ...any) pgx.Row
}, appID string) (Audience, error) {
	out := Audience{AppID: appID, Organisations: []Member{}, People: []Member{}}
	var exists bool
	if err := q.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM registry.core_apps WHERE app_id = $1),
		EXISTS (SELECT 1 FROM registry.app_audience WHERE app_id = $1)`, appID).Scan(&out.Core, &exists); err != nil || !exists {
		return out, err
	}
	out.Restricted = true
	rows, err := q.Query(ctx, `SELECT t.id::text, t.name, '' FROM registry.app_audience a
		JOIN registry.tenants t ON t.id = ANY(a.tenant_ids) WHERE a.app_id = $1 ORDER BY t.name`, appID)
	if err != nil {
		return out, err
	}
	if out.Organisations, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Member]); err != nil {
		return out, err
	}
	rows, err = q.Query(ctx, `SELECT u.id::text, u.name, u.email FROM registry.app_audience a
		JOIN registry.users u ON u.id = ANY(a.user_ids) WHERE a.app_id = $1 ORDER BY u.name, u.email`, appID)
	if err != nil {
		return out, err
	}
	out.People, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Member])
	return out, err
}

// appSet is the ids one of the console's app tables holds, for the store's
// badges: registry.app_audience (kept to a list) or registry.core_apps.
func appSet(ctx context.Context, q interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
}, table string) (map[string]bool, error) {
	rows, err := q.Query(ctx, `SELECT app_id FROM registry.`+table)
	if err != nil {
		return nil, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	out := make(map[string]bool, len(ids))
	for _, id := range ids {
		out[id] = true
	}
	return out, err
}

// handleAudience answers GET /catalog/audience/{id}.
func (s *Service) handleAudience(w http.ResponseWriter, r *http.Request) {
	audience, err := readAudience(operator.Scoped(r.Context()), s.db, chi.URLParam(r, "id"))
	if err != nil {
		operator.Fail(w, err, "could not read who the app is open to")
		return
	}
	httpx.JSON(w, http.StatusOK, audience)
}

// handleSetAudience answers PUT /catalog/audience/{id} {core, restricted,
// organisation_ids, person_ids, reason}: everyone's and installed for
// everyone (core), everyone, or only those listed.
func (s *Service) handleSetAudience(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	appID := chi.URLParam(r, "id")
	var body struct {
		Core            bool     `json:"core"`
		Restricted      bool     `json:"restricted"`
		OrganisationIDs []string `json:"organisation_ids"`
		PersonIDs       []string `json:"person_ids"`
		Reason          string   `json:"reason"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if len(body.Reason) > 500 {
		httpx.Error(w, http.StatusBadRequest, "reason must be 500 characters or less")
		return
	}
	if body.Core {
		if ok, err := s.organisationApp(r.Context(), appID); err != nil || !ok {
			operator.Fail(w, orInvalid(err, "only an organisation app of the catalogue can be core"), "could not change who the app is open to")
			return
		}
		body.Restricted = false
	}
	if !body.Restricted {
		body.OrganisationIDs, body.PersonIDs = nil, nil
	}
	if body.OrganisationIDs == nil {
		body.OrganisationIDs = []string{}
	}
	if body.PersonIDs == nil {
		body.PersonIDs = []string{}
	}
	before, err := readAudience(operator.Scoped(r.Context()), s.db, appID)
	if err != nil {
		operator.Fail(w, err, "could not read who the app is open to")
		return
	}
	err = s.op.Do(r.Context(), sess, operator.Change{
		Action: "catalog.audience", TargetType: "app", TargetID: appID, Reason: body.Reason,
		Before: before,
		After:  map[string]any{"core": body.Core, "restricted": body.Restricted, "organisations": body.OrganisationIDs, "people": body.PersonIDs},
	}, func(ctx context.Context, tx pgx.Tx) error {
		if body.Core {
			if _, err := tx.Exec(ctx, `INSERT INTO registry.core_apps (app_id, added_by) VALUES ($1, $2::uuid)
				ON CONFLICT (app_id) DO NOTHING`, appID, sess.ID); err != nil {
				return err
			}
		} else if _, err := tx.Exec(ctx, `DELETE FROM registry.core_apps WHERE app_id = $1`, appID); err != nil {
			return err
		}
		if !body.Restricted {
			_, err := tx.Exec(ctx, `DELETE FROM registry.app_audience WHERE app_id = $1`, appID)
			return err
		}
		_, err := tx.Exec(ctx, `INSERT INTO registry.app_audience (app_id, tenant_ids, user_ids, updated_by, updated_at)
			VALUES ($1, $2::uuid[], $3::uuid[], $4::uuid, NOW())
			ON CONFLICT (app_id) DO UPDATE SET tenant_ids = EXCLUDED.tenant_ids, user_ids = EXCLUDED.user_ids,
			    updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
			appID, body.OrganisationIDs, body.PersonIDs, sess.ID)
		if isInvalidUUID(err) {
			return operator.Invalid("an organisation or a person id is not an id")
		}
		return err
	})
	if err != nil {
		operator.Fail(w, err, "could not change who the app is open to")
		return
	}
	s.appsChanged()
	if body.Core != before.Core {
		s.coreChanged()
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

// organisationApp reports whether the catalogue carries appID as an organisation app.
func (s *Service) organisationApp(ctx context.Context, appID string) (bool, error) {
	global, err := s.catalogFn(ctx)
	for _, app := range global {
		if app.ID == appID {
			return appcatalog.Kind(app.Manifest) == appcatalog.KindOrganisation, err
		}
	}
	return false, err
}

// orInvalid is err, or a refusal saying why when there is none.
func orInvalid(err error, why string) error {
	if err != nil {
		return err
	}
	return operator.Invalid("%s", why)
}

// isInvalidUUID is PostgreSQL refusing a malformed uuid (22P02).
func isInvalidUUID(err error) bool {
	var pgErr interface{ SQLState() string }
	return errors.As(err, &pgErr) && pgErr.SQLState() == "22P02"
}
