/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A person's tasks in «Work» (/work, frontends/classic/src/features/work).
 *
 * A task is one thing a person handed the assistant and the conversation that
 * followed: what they asked, what the assistant answered and which tools it
 * used. The assistant itself is POST /ai/chat (internal/workspace/ai); the page
 * asks it and keeps each turn here, so a task is still there after a reload,
 * on another device, and in the sidebar's list. Kept in registry.person_tasks
 * and registry.person_task_turns (migration 00181): the person's own, like
 * what an assistant sends them (received.go).
 */

package person

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

const (
	taskTitleMax  = 200
	taskTurnMax   = 100000
	taskToolsMax  = 50
	taskListLimit = 200
	// A task's conversation as one read: the assistant is sent at most the
	// last twenty turns (internal/workspace/ai), the page shows more.
	taskTurnLimit = 500
)

// Task is one thing a person handed the assistant.
type Task struct {
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	Status    string    `json:"status"`
	Pinned    bool      `json:"pinned"`
	Origin    string    `json:"origin"`
	ProjectID *string   `json:"project_id"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
	Turns     []Turn    `json:"turns,omitempty"`
}

// Turn is one step of a task's conversation.
type Turn struct {
	ID        string    `json:"id"`
	Role      string    `json:"role"`
	Text      string    `json:"text"`
	Tools     []string  `json:"tools"`
	Degraded  bool      `json:"degraded"`
	CreatedAt time.Time `json:"created_at"`
}

var errTaskInvalid = errors.New("invalid task")

// taskTitle is what a task is called: the first line of what was asked, cut to fit.
func taskTitle(s string) string {
	s = strings.TrimSpace(s)
	if line, _, found := strings.Cut(s, "\n"); found {
		s = strings.TrimSpace(line)
	}
	if utf8.RuneCountInString(s) > taskTitleMax {
		s = string([]rune(s)[:taskTitleMax-1]) + "…"
	}
	return s
}

func validTurn(role, text string, tools []string) bool {
	if role != "user" && role != "model" {
		return false
	}
	if strings.TrimSpace(text) == "" || utf8.RuneCountInString(text) > taskTurnMax || len(tools) > taskToolsMax {
		return false
	}
	for _, tool := range tools {
		if tool == "" || len(tool) > 100 {
			return false
		}
	}
	return true
}

// CreateTask starts a task with what the person asked.
func (s *Store) CreateTask(ctx context.Context, userID, prompt string) (Task, error) {
	return s.createTask(ctx, userID, prompt, "person", "")
}

// createTask starts one for the person or for one of their schedules.
// A project that is not the person's is no project: the task is filed under none.
func (s *Store) createTask(ctx context.Context, userID, prompt, origin, projectID string) (Task, error) {
	title := taskTitle(prompt)
	if title == "" || !validTurn("user", prompt, nil) {
		return Task{}, errTaskInvalid
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return Task{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	var task Task
	if err := tx.QueryRow(ctx,
		`INSERT INTO registry.person_tasks (user_id, title, origin, project_id)
		 VALUES ($1, $2, $3, (SELECT id FROM registry.person_projects WHERE user_id = $1 AND id::text = $4))
		 RETURNING id::text, title, status, pinned, origin, project_id::text, created_at, updated_at`, userID, title, origin, projectID).
		Scan(&task.ID, &task.Title, &task.Status, &task.Pinned, &task.Origin, &task.ProjectID, &task.CreatedAt, &task.UpdatedAt); err != nil {
		return Task{}, err
	}
	turn, err := insertTurn(ctx, tx, userID, task.ID, "user", prompt, nil, false)
	if err != nil {
		return Task{}, err
	}
	task.Turns = []Turn{turn}
	return task, tx.Commit(ctx)
}

type queryRower interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func insertTurn(ctx context.Context, q queryRower, userID, taskID, role, text string, tools []string, degraded bool) (Turn, error) {
	if tools == nil {
		tools = []string{}
	}
	encoded, err := json.Marshal(tools)
	if err != nil {
		return Turn{}, err
	}
	turn := Turn{Role: role, Text: text, Tools: tools, Degraded: degraded}
	err = q.QueryRow(ctx,
		`INSERT INTO registry.person_task_turns (task_id, user_id, role, body, tools, degraded)
		 VALUES ($1, $2, $3, $4, $5::jsonb, $6) RETURNING id::text, created_at`,
		taskID, userID, role, text, string(encoded), degraded).Scan(&turn.ID, &turn.CreatedAt)
	return turn, err
}

// AddTurn keeps one more step of a task's conversation. A model's turn settles
// the task: done, or failed when the assistant could not answer.
func (s *Store) AddTurn(ctx context.Context, userID, taskID, role, text string, tools []string, degraded bool) (Turn, error) {
	if !validTurn(role, text, tools) {
		return Turn{}, errTaskInvalid
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return Turn{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	status := "running"
	if role == "model" {
		status = "done"
		if degraded {
			status = "failed"
		}
	}
	tag, err := tx.Exec(ctx,
		`UPDATE registry.person_tasks SET status = $3, updated_at = now() WHERE user_id = $1 AND id = $2`,
		userID, taskID, status)
	if err != nil {
		return Turn{}, err
	}
	if tag.RowsAffected() == 0 {
		return Turn{}, pgx.ErrNoRows
	}
	turn, err := insertTurn(ctx, tx, userID, taskID, role, text, tools, degraded)
	if err != nil {
		return Turn{}, err
	}
	return turn, tx.Commit(ctx)
}

// Tasks are the person's, pinned first, the latest first.
func (s *Store) Tasks(ctx context.Context, userID string) ([]Task, error) {
	rows, err := s.db.Query(ctx,
		`SELECT id::text, title, status, pinned, origin, project_id::text, created_at, updated_at FROM registry.person_tasks
		  WHERE user_id = $1 ORDER BY pinned DESC, updated_at DESC, id DESC LIMIT $2`, userID, taskListLimit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	tasks := []Task{}
	for rows.Next() {
		var task Task
		if err := rows.Scan(&task.ID, &task.Title, &task.Status, &task.Pinned, &task.Origin, &task.ProjectID, &task.CreatedAt, &task.UpdatedAt); err != nil {
			return nil, err
		}
		tasks = append(tasks, task)
	}
	return tasks, rows.Err()
}

// Task is one, with its conversation in order.
func (s *Store) Task(ctx context.Context, userID, taskID string) (Task, error) {
	var task Task
	if err := s.db.QueryRow(ctx,
		`SELECT id::text, title, status, pinned, origin, project_id::text, created_at, updated_at FROM registry.person_tasks
		  WHERE user_id = $1 AND id = $2`, userID, taskID).
		Scan(&task.ID, &task.Title, &task.Status, &task.Pinned, &task.Origin, &task.ProjectID, &task.CreatedAt, &task.UpdatedAt); err != nil {
		return Task{}, err
	}
	rows, err := s.db.Query(ctx,
		`SELECT id::text, role, body, tools, degraded, created_at FROM registry.person_task_turns
		  WHERE user_id = $1 AND task_id = $2 ORDER BY created_at, id LIMIT $3`, userID, taskID, taskTurnLimit)
	if err != nil {
		return Task{}, err
	}
	defer rows.Close()
	task.Turns = []Turn{}
	for rows.Next() {
		var turn Turn
		var tools []byte
		if err := rows.Scan(&turn.ID, &turn.Role, &turn.Text, &tools, &turn.Degraded, &turn.CreatedAt); err != nil {
			return Task{}, err
		}
		if err := json.Unmarshal(tools, &turn.Tools); err != nil || turn.Tools == nil {
			turn.Tools = []string{}
		}
		task.Turns = append(task.Turns, turn)
	}
	return task, rows.Err()
}

// UpdateTask renames, pins or unpins.
func (s *Store) UpdateTask(ctx context.Context, userID, taskID string, title *string, pinned *bool) (Task, error) {
	return s.updateTask(ctx, userID, taskID, title, pinned, nil)
}

// updateTask also files a task under a project (an id) or under none ("").
func (s *Store) updateTask(ctx context.Context, userID, taskID string, title *string, pinned *bool, project *string) (Task, error) {
	if title != nil {
		t := taskTitle(*title)
		if t == "" {
			return Task{}, errTaskInvalid
		}
		title = &t
	}
	var task Task
	err := s.db.QueryRow(ctx,
		`UPDATE registry.person_tasks
		    SET title = coalesce($3, title), pinned = coalesce($4, pinned),
		        project_id = CASE WHEN $5::text IS NULL THEN project_id
		                          ELSE (SELECT id FROM registry.person_projects WHERE user_id = $1 AND id::text = $5) END
		  WHERE user_id = $1 AND id = $2
		  RETURNING id::text, title, status, pinned, origin, project_id::text, created_at, updated_at`, userID, taskID, title, pinned, project).
		Scan(&task.ID, &task.Title, &task.Status, &task.Pinned, &task.Origin, &task.ProjectID, &task.CreatedAt, &task.UpdatedAt)
	return task, err
}

// DeleteTask forgets a task and its conversation.
func (s *Store) DeleteTask(ctx context.Context, userID, taskID string) error {
	_, err := s.db.Exec(ctx, `DELETE FROM registry.person_tasks WHERE user_id = $1 AND id = $2`, userID, taskID)
	return err
}

// taskID is the {id} in the path, or a 404 already written.
func taskID(w http.ResponseWriter, r *http.Request) (string, bool) {
	id := chi.URLParam(r, "id")
	if uuid.Validate(id) != nil {
		httpx.Error(w, http.StatusNotFound, "not found")
		return "", false
	}
	return id, true
}

func taskFailure(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		httpx.Error(w, http.StatusNotFound, "not found")
	case errors.Is(err, errTaskInvalid):
		httpx.Error(w, http.StatusBadRequest, "a task needs some text, at most 100 000 characters")
	default:
		httpx.ServerError(w, r, err, "failed to keep the task")
	}
}

// HandleTasks lists the caller's tasks (GET) or starts one (POST {prompt}).
func (s *Store) HandleTasks(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	if r.Method == http.MethodPost {
		var req struct {
			Prompt    string `json:"prompt"`
			ProjectID string `json:"project_id"`
		}
		if err := httpx.DecodeLimited(r, &req, 512<<10); err != nil {
			httpx.Error(w, http.StatusBadRequest, "invalid task")
			return
		}
		task, err := s.createTask(r.Context(), userID, req.Prompt, "person", req.ProjectID)
		if err != nil {
			taskFailure(w, r, err)
			return
		}
		httpx.JSON(w, http.StatusCreated, task)
		return
	}
	tasks, err := s.Tasks(r.Context(), userID)
	if err != nil {
		taskFailure(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"items": tasks})
}

// HandleTask reads one task (GET), renames or pins it (PATCH), or forgets it (DELETE).
func (s *Store) HandleTask(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	id, ok := taskID(w, r)
	if !ok {
		return
	}
	switch r.Method {
	case http.MethodDelete:
		if err := s.DeleteTask(r.Context(), userID, id); err != nil {
			taskFailure(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	case http.MethodPatch:
		var req struct {
			Title     *string `json:"title"`
			Pinned    *bool   `json:"pinned"`
			ProjectID *string `json:"project_id"`
		}
		if err := httpx.DecodeLimited(r, &req, 16<<10); err != nil {
			httpx.Error(w, http.StatusBadRequest, "invalid task")
			return
		}
		task, err := s.updateTask(r.Context(), userID, id, req.Title, req.Pinned, req.ProjectID)
		if err != nil {
			taskFailure(w, r, err)
			return
		}
		httpx.JSON(w, http.StatusOK, task)
	default:
		task, err := s.Task(r.Context(), userID, id)
		if err != nil {
			taskFailure(w, r, err)
			return
		}
		httpx.JSON(w, http.StatusOK, task)
	}
}

// HandleTaskTurn keeps one more step of a task (POST {role, text, tools, degraded}).
func (s *Store) HandleTaskTurn(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	id, ok := taskID(w, r)
	if !ok {
		return
	}
	var req struct {
		Role     string   `json:"role"`
		Text     string   `json:"text"`
		Tools    []string `json:"tools"`
		Degraded bool     `json:"degraded"`
	}
	if err := httpx.DecodeLimited(r, &req, 512<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid turn")
		return
	}
	turn, err := s.AddTurn(r.Context(), userID, id, req.Role, req.Text, req.Tools, req.Degraded)
	if err != nil {
		taskFailure(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusCreated, turn)
}
