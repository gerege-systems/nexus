/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package launch decides whether the public site may open.
//
// The setup wizard ends at the console with the site closed
// (settings.Launched). What the site needs before anybody can use it is a
// list, read here from what the deployment already has, and the same list is
// what the console's getting-started screen shows and what the settings
// screen asks before it lets platform.launched become true. One answer, so
// the screen cannot say "ready" while the switch refuses, or the other way
// round.
package launch

import (
	"context"
	"errors"
	"net/http"
	"os"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/credentials"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ErrNotReady is opening the site with a required step not done.
var ErrNotReady = errors.New("the site cannot open yet: finish getting started first")

// Item is one step of getting started. Detail is a short machine word the
// screen translates ("eid_unconfigured", "no_method"), empty when there is
// nothing to add.
type Item struct {
	ID       string `json:"id"`
	Required bool   `json:"required"`
	Done     bool   `json:"done"`
	Detail   string `json:"detail,omitempty"`
}

// Service answers the list.
type Service struct {
	op *operator.Console
	db *pgxpool.Pool
}

// New builds it. It performs no I/O.
func New(op *operator.Console, db *pgxpool.Pool) *Service { return &Service{op: op, db: db} }

// Items is getting started, in the order it is done.
func (s *Service) Items(ctx context.Context) ([]Item, error) {
	items := []Item{s.system(), s.signIn()}
	organisation, err := s.organisation(ctx)
	if err != nil {
		return nil, err
	}
	items = append(items, organisation,
		// Recommended, not required: the site works without them, with those
		// features off.
		Item{ID: "ai", Done: credentials.AIKey() != ""},
		Item{ID: "core_register", Done: credentials.Get(credentials.GeregeAPIKey) != ""},
	)
	return items, nil
}

// Ready is nil when every required step is done.
func (s *Service) Ready(ctx context.Context) error {
	items, err := s.Items(ctx)
	if err != nil {
		return err
	}
	var missing []string
	for _, item := range items {
		if item.Required && !item.Done {
			missing = append(missing, item.ID)
		}
	}
	if len(missing) > 0 {
		return errors.Join(ErrNotReady, errors.New("not done: "+strings.Join(missing, ", ")))
	}
	return nil
}

// system is what only the environment can set. The wizard already refused to
// start without these in production; a deployment whose variables changed
// since is caught here.
func (s *Service) system() Item {
	item := Item{ID: "system", Required: true, Done: true}
	switch {
	case !security.EncryptionConfigured():
		item.Done, item.Detail = false, "no_encryption_key"
	case strings.TrimSpace(os.Getenv("PUBLIC_ORIGIN")) == "" && config.IsProduction():
		item.Done, item.Detail = false, "no_public_origin"
	}
	return item
}

// signIn needs one way in that works, and no switched-on way that does not.
// e-ID counts as on when both it and the password are off (settings.EIDLogin),
// so a deployment that turned everything off still has to connect e-ID.
func (s *Service) signIn() Item {
	item := Item{ID: "signin", Required: true}
	password := settings.Bool(settings.UsernameLogin)
	eidOn := settings.Bool(settings.EIDLogin) || !password
	eid := eidOn && s.op.EIDReady()
	// The console's auth.google_client_id, GOOGLE_LOGIN_CLIENT_ID as its
	// fallback: the same value ssoclient.GoogleLoginConfig switches on.
	google := settings.Bool(settings.GoogleLogin) && strings.TrimSpace(credentials.Get(credentials.GoogleClientID)) != ""
	switch {
	case eidOn && !eid:
		item.Detail = "eid_unconfigured"
	case !password && !eid && !google:
		item.Detail = "no_method"
	default:
		item.Done = true
	}
	return item
}

// organisation needs one organisation somebody can run: an active member
// holding its admin role.
func (s *Service) organisation(ctx context.Context) (Item, error) {
	item := Item{ID: "organisation", Required: true}
	var organisations int
	var administered bool
	err := s.db.QueryRow(operator.Scoped(ctx),
		`SELECT (SELECT COUNT(*) FROM registry.tenants WHERE kind = 'organisation'),
		        EXISTS (SELECT 1
		                  FROM registry.tenants t
		                  JOIN workspace.memberships m ON m.tenant_id = t.id AND m.active
		                  JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		                  JOIN workspace.roles r ON r.id = mr.role_id AND r.tenant_id = t.id AND r.code = 'admin'
		                 WHERE t.kind = 'organisation')`).Scan(&organisations, &administered)
	if err != nil {
		return item, err
	}
	switch {
	case organisations == 0:
		item.Detail = "no_organisation"
	case !administered:
		item.Detail = "no_admin"
	default:
		item.Done = true
	}
	return item, nil
}

// Routes serves the list to any signed-in operator.
func (s *Service) Routes(r chi.Router) {
	r.Get("/launch", func(w http.ResponseWriter, r *http.Request) {
		items, err := s.Items(r.Context())
		if err != nil {
			operator.Fail(w, err, "read getting started")
			return
		}
		ready := true
		for _, item := range items {
			if item.Required && !item.Done {
				ready = false
			}
		}
		httpx.JSON(w, http.StatusOK, map[string]any{
			"launched": settings.Bool(settings.Launched), "ready": ready, "items": items,
		})
	})
}
