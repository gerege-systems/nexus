/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Work»'s tasks (work.go): a task keeps its conversation, a model's answer
 * settles it, and a person sees only their own.
 */

package person_test

import (
	"context"
	"errors"
	"testing"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
)

func TestATaskKeepsItsConversation(t *testing.T) {
	pool := openPool(t)
	_, userID := seedPerson(t, pool)
	_, other := seedPerson(t, pool)
	store := person.New(pool)
	ctx := context.Background()

	task, err := store.CreateTask(ctx, userID, "Хүсэлтүүдийг нэгтгэ\nэнэ долоо хоногийнхыг")
	if err != nil {
		t.Fatal(err)
	}
	if task.Title != "Хүсэлтүүдийг нэгтгэ" || task.Status != "running" || len(task.Turns) != 1 {
		t.Fatalf("a new task: %+v", task)
	}
	if _, err := store.AddTurn(ctx, userID, task.ID, "model", "Бэлэн", []string{"list_requests"}, false); err != nil {
		t.Fatal(err)
	}
	got, err := store.Task(ctx, userID, task.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.Status != "done" || len(got.Turns) != 2 || got.Turns[1].Tools[0] != "list_requests" {
		t.Fatalf("after the answer: %+v", got)
	}
	if _, err := store.AddTurn(ctx, userID, task.ID, "model", "Алдаа", nil, true); err != nil {
		t.Fatal(err)
	}
	if got, _ = store.Task(ctx, userID, task.ID); got.Status != "failed" {
		t.Fatalf("a degraded answer fails the task: %s", got.Status)
	}

	pinned := true
	if got, err = store.UpdateTask(ctx, userID, task.ID, nil, &pinned); err != nil || !got.Pinned {
		t.Fatalf("pin: %+v %v", got, err)
	}

	if _, err := store.Task(ctx, other, task.ID); !errors.Is(err, pgx.ErrNoRows) {
		t.Fatalf("another person reads it: %v", err)
	}
	if _, err := store.AddTurn(ctx, other, task.ID, "user", "x", nil, false); !errors.Is(err, pgx.ErrNoRows) {
		t.Fatalf("another person writes into it: %v", err)
	}
	if list, _ := store.Tasks(ctx, other); len(list) != 0 {
		t.Fatalf("another person lists it: %v", list)
	}

	if err := store.DeleteTask(ctx, userID, task.ID); err != nil {
		t.Fatal(err)
	}
	if list, _ := store.Tasks(ctx, userID); len(list) != 0 {
		t.Fatalf("after deleting: %v", list)
	}
}

func TestATaskNeedsSomeText(t *testing.T) {
	pool := openPool(t)
	_, userID := seedPerson(t, pool)
	if _, err := person.New(pool).CreateTask(context.Background(), userID, "   "); err == nil {
		t.Fatal("an empty task was kept")
	}
}
