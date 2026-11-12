/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Work»'s schedules (schedules.go) against a database: a schedule is its
 * person's alone, one that is switched off is never started however far past
 * its time, and one that is due becomes a task once.
 */

package person_test

import (
	"context"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
)

func TestAScheduleBecomesATaskWhenItIsDue(t *testing.T) {
	pool := openPool(t)
	_, userID := seedPerson(t, pool)
	_, other := seedPerson(t, pool)
	store := person.New(pool)
	router := workRouter(store)
	ctx := context.Background()

	schedule := func(id string) person.Schedule {
		t.Helper()
		list := workAnswer[struct {
			Items []person.Schedule `json:"items"`
		}](t, workDo(t, router, http.MethodGet, "/api/v1/me/schedules", userID, ""), http.StatusOK)
		for _, k := range list.Items {
			if k.ID == id {
				return k
			}
		}
		t.Fatalf("schedule %s is not among the person's: %+v", id, list.Items)
		return person.Schedule{}
	}
	tasks := func() []person.Task {
		t.Helper()
		list, err := store.Tasks(ctx, userID)
		if err != nil {
			t.Fatal(err)
		}
		return list
	}
	// overdue puts a schedule a minute past its time, switched on or off.
	overdue := func(id string, enabled bool) {
		t.Helper()
		if _, err := pool.Exec(ctx,
			`UPDATE registry.person_schedules SET enabled = $2, next_run_at = now() - interval '1 minute' WHERE id = $1`, id, enabled); err != nil {
			t.Fatal(err)
		}
	}

	for _, refused := range []string{
		`not json`,
		`{"prompt":"x","cadence":"hourly","at_time":"08:40"}`,
		`{"prompt":"x","cadence":"daily","at_time":"8:40"}`,
		`{"prompt":"  ","cadence":"daily","at_time":"08:40"}`,
		`{"prompt":"x","cadence":"daily","at_time":"08:40","timezone":"Mars/Olympus_Mons"}`,
	} {
		if rec := workDo(t, router, http.MethodPost, "/api/v1/me/schedules", userID, refused); rec.Code != http.StatusBadRequest {
			t.Fatalf("%s answered %d %s", refused, rec.Code, rec.Body)
		}
	}

	before := time.Now()
	made := workAnswer[person.Schedule](t, workDo(t, router, http.MethodPost, "/api/v1/me/schedules", userID,
		`{"prompt":"Тайлан бэлд\nэнэ сарынхыг","cadence":"once","at_time":"08:40"}`), http.StatusCreated)
	ulaanbaatar, err := time.LoadLocation("Asia/Ulaanbaatar")
	if err != nil {
		t.Fatal(err)
	}
	if !made.Enabled || made.Timezone != "Asia/Ulaanbaatar" || made.NextRunAt == nil || made.LastRunAt != nil || made.LastTask != nil {
		t.Fatalf("a new schedule: %+v", made)
	}
	if next := *made.NextRunAt; !next.After(before) || next.After(time.Now().Add(24*time.Hour)) || next.In(ulaanbaatar).Format("15:04") != "08:40" {
		t.Fatalf("a new schedule is next due %s", next)
	}
	path := "/api/v1/me/schedules/" + made.ID

	// It is its person's: another sees none, and can neither switch nor run it.
	if rec := workDo(t, router, http.MethodGet, "/api/v1/me/schedules", other, ""); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"items":[]`) {
		t.Fatalf("another person's schedules: %d %s", rec.Code, rec.Body)
	}
	if rec := workDo(t, router, http.MethodPatch, path, other, `{"enabled":false}`); rec.Code != http.StatusNotFound {
		t.Fatalf("another person switched it: %d %s", rec.Code, rec.Body)
	}
	if rec := workDo(t, router, http.MethodPost, path+"/run", other, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("another person ran it: %d %s", rec.Code, rec.Body)
	}
	if rec := workDo(t, router, http.MethodDelete, path, other, ""); rec.Code != http.StatusNoContent || !schedule(made.ID).Enabled {
		t.Fatalf("another person deleted it: %d %s", rec.Code, rec.Body)
	}

	// Switched off it has no next time, and is not started however late it is.
	off := workAnswer[person.Schedule](t, workDo(t, router, http.MethodPatch, path, userID, `{"enabled":false}`), http.StatusOK)
	if off.Enabled || off.NextRunAt != nil {
		t.Fatalf("switched off: %+v", off)
	}
	if rec := workDo(t, router, http.MethodPatch, path, userID, `{}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("a switch that says neither: %d %s", rec.Code, rec.Body)
	}
	overdue(made.ID, false)
	store.RunDueSchedules(ctx)
	if got := tasks(); len(got) != 0 {
		t.Fatalf("a schedule that is switched off was started: %+v", got)
	}

	// Switched on and past its time, it is one task — once, however many ticks.
	overdue(made.ID, true)
	store.RunDueSchedules(ctx)
	store.RunDueSchedules(ctx)
	started := tasks()
	if len(started) != 1 || started[0].Origin != "schedule" || started[0].Title != "Тайлан бэлд" {
		t.Fatalf("the task of a due schedule: %+v", started)
	}
	// A «once» that has run is off, and names what it started.
	if ran := schedule(made.ID); ran.Enabled || ran.NextRunAt != nil || ran.LastRunAt == nil || ran.LastTask == nil || *ran.LastTask != started[0].ID {
		t.Fatalf("a «once» after it ran: %+v", ran)
	}

	// Run by hand it is a task too, and that moves nothing.
	byHand := workAnswer[person.Task](t, workDo(t, router, http.MethodPost, path+"/run", userID, ""), http.StatusCreated)
	if byHand.Origin != "schedule" || byHand.ID == started[0].ID || len(tasks()) != 2 {
		t.Fatalf("run by hand: %+v, %d tasks", byHand, len(tasks()))
	}
	if ran := schedule(made.ID); ran.Enabled || ran.NextRunAt != nil || ran.LastTask == nil || *ran.LastTask != byHand.ID {
		t.Fatalf("after running it by hand: %+v", ran)
	}

	// One that repeats is moved on to its next time instead of switched off.
	daily := workAnswer[person.Schedule](t, workDo(t, router, http.MethodPost, "/api/v1/me/schedules", userID,
		`{"prompt":"Өглөөний тойм","cadence":"daily","at_time":"06:00","timezone":"UTC"}`), http.StatusCreated)
	overdue(daily.ID, true)
	store.RunDueSchedules(ctx)
	if ran := schedule(daily.ID); !ran.Enabled || ran.NextRunAt == nil || !ran.NextRunAt.After(time.Now()) || ran.LastTask == nil ||
		ran.NextRunAt.UTC().Format("15:04") != "06:00" {
		t.Fatalf("a daily schedule after it ran: %+v", ran)
	}
	if len(tasks()) != 3 {
		t.Fatalf("want three tasks, got %+v", tasks())
	}

	if rec := workDo(t, router, http.MethodDelete, path, userID, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("delete: %d %s", rec.Code, rec.Body)
	}
	if rec := workDo(t, router, http.MethodPatch, path, userID, `{"enabled":true}`); rec.Code != http.StatusNotFound {
		t.Fatalf("a deleted schedule was switched on: %d %s", rec.Code, rec.Body)
	}
}
