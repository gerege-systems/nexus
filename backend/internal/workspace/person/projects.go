/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

// Project groups a person's tasks in «Work»'s sidebar. Folder is the desktop
// app's working directory for it, when one was chosen there.
type Project struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Folder    *string   `json:"folder"`
	CreatedAt time.Time `json:"created_at"`
}

func validProject(name string, folder *string) bool {
	name = strings.TrimSpace(name)
	return name != "" && utf8.RuneCountInString(name) <= 100 && (folder == nil || utf8.RuneCountInString(*folder) <= 500)
}

// HandleProjects lists the person's projects (GET) or makes one (POST {name, folder}).
func (s *Store) HandleProjects(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	if r.Method == http.MethodPost {
		var req struct {
			Name   string  `json:"name"`
			Folder *string `json:"folder"`
		}
		if httpx.DecodeLimited(r, &req, 8<<10) != nil || !validProject(req.Name, req.Folder) {
			workFailure(w, r, invalid("a project needs a name of at most 100 characters"), "make the project")
			return
		}
		if req.Folder != nil && strings.TrimSpace(*req.Folder) == "" {
			req.Folder = nil
		}
		var p Project
		if err := s.db.QueryRow(r.Context(),
			`INSERT INTO registry.person_projects (user_id, name, folder) VALUES ($1, $2, $3)
			 RETURNING id::text, name, folder, created_at`, userID, strings.TrimSpace(req.Name), req.Folder).
			Scan(&p.ID, &p.Name, &p.Folder, &p.CreatedAt); err != nil {
			workFailure(w, r, err, "make the project")
			return
		}
		httpx.JSON(w, http.StatusCreated, p)
		return
	}
	rows, err := s.db.Query(r.Context(),
		`SELECT id::text, name, folder, created_at FROM registry.person_projects WHERE user_id = $1 ORDER BY created_at, id`, userID)
	if err != nil {
		workFailure(w, r, err, "read the projects")
		return
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Project])
	if err != nil {
		workFailure(w, r, err, "read the projects")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"items": list})
}

// HandleProject renames one (PATCH {name}) or removes it (DELETE); its tasks stay.
func (s *Store) HandleProject(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if uuid.Validate(id) != nil {
		httpx.Error(w, http.StatusNotFound, "not found")
		return
	}
	if r.Method == http.MethodDelete {
		if _, err := s.db.Exec(r.Context(), `DELETE FROM registry.person_projects WHERE user_id = $1 AND id = $2`, userID, id); err != nil {
			workFailure(w, r, err, "remove the project")
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	var req struct {
		Name string `json:"name"`
	}
	if httpx.DecodeLimited(r, &req, 4<<10) != nil || !validProject(req.Name, nil) {
		workFailure(w, r, invalid("a project needs a name of at most 100 characters"), "rename the project")
		return
	}
	var p Project
	if err := s.db.QueryRow(r.Context(),
		`UPDATE registry.person_projects SET name = $3 WHERE user_id = $1 AND id = $2 RETURNING id::text, name, folder, created_at`,
		userID, id, strings.TrimSpace(req.Name)).Scan(&p.ID, &p.Name, &p.Folder, &p.CreatedAt); err != nil {
		workFailure(w, r, err, "rename the project")
		return
	}
	httpx.JSON(w, http.StatusOK, p)
}
