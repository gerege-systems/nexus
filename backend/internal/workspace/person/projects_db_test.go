/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Work»'s projects (projects.go): a task starts in one or is filed there
 * later, never in somebody else's, and outlives the project.
 */

package person_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

func TestATaskLivesInAProjectOfItsOwner(t *testing.T) {
	pool := openPool(t)
	_, mine := seedPerson(t, pool)
	_, theirs := seedPerson(t, pool)
	store := person.New(pool)
	r := chi.NewRouter()
	r.Post("/projects", store.HandleProjects)
	r.Delete("/projects/{id}", store.HandleProject)
	r.Post("/tasks", store.HandleTasks)
	r.Patch("/tasks/{id}", store.HandleTask)
	do := func(user, method, path, body string) (int, map[string]any) {
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		req = req.WithContext(nexus.WithPersonScope(nexus.WithUser(context.Background(), nexus.UserClaims{UserID: user})))
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		out := map[string]any{}
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return rec.Code, out
	}

	code, project := do(mine, http.MethodPost, "/projects", `{"name":"Тайлан"}`)
	if code != http.StatusCreated {
		t.Fatalf("project: %d", code)
	}
	pid := project["id"].(string)
	_, task := do(mine, http.MethodPost, "/tasks", `{"prompt":"Сарын тойм","project_id":"`+pid+`"}`)
	if task["project_id"] != pid {
		t.Fatalf("a task started in my project: %v", task["project_id"])
	}
	_, theirTask := do(theirs, http.MethodPost, "/tasks", `{"prompt":"Миний ажил","project_id":"`+pid+`"}`)
	if theirTask["project_id"] != nil {
		t.Fatalf("a task filed in someone else's project: %v", theirTask["project_id"])
	}
	_, moved := do(mine, http.MethodPatch, "/tasks/"+task["id"].(string), `{"project_id":""}`)
	if moved["project_id"] != nil {
		t.Fatalf("taken out of the project: %v", moved["project_id"])
	}
	_, back := do(mine, http.MethodPatch, "/tasks/"+task["id"].(string), `{"project_id":"`+pid+`"}`)
	if back["project_id"] != pid {
		t.Fatalf("filed back: %v", back["project_id"])
	}
	if code, _ := do(mine, http.MethodDelete, "/projects/"+pid, ""); code != http.StatusNoContent {
		t.Fatalf("remove: %d", code)
	}
	got, err := store.Task(context.Background(), mine, task["id"].(string))
	if err != nil || got.ProjectID != nil {
		t.Fatalf("the task after its project went: %+v %v", got.ProjectID, err)
	}
}
