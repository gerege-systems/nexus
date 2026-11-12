/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"errors"
	"strings"
	"testing"
	"time"
)

// nextRun decides when a person's schedule is next due, and nothing else
// does: what it answers is written to next_run_at and the loop only compares
// that with now(). The day is the schedule's own zone's, not the server's.
func TestNextRun(t *testing.T) {
	const ub, ny = "Asia/Ulaanbaatar", "America/New_York"
	cases := []struct {
		name     string
		cadence  string
		atTime   string
		timezone string
		after    string
		ran      bool
		want     string // empty: not due again
	}{
		// 2026-11-12 is a Thursday.
		{"daily, later today", "daily", "08:40", ub, "2026-11-12T08:00:00+08:00", false, "2026-11-12T08:40:00+08:00"},
		{"daily, already past today", "daily", "08:40", ub, "2026-11-12T09:00:00+08:00", false, "2026-11-13T08:40:00+08:00"},
		{"daily, at the very minute", "daily", "08:40", ub, "2026-11-12T08:40:00+08:00", false, "2026-11-13T08:40:00+08:00"},
		{"daily, a second before", "daily", "08:40", ub, "2026-11-12T08:39:59+08:00", false, "2026-11-12T08:40:00+08:00"},
		{"daily, after it ran", "daily", "08:40", ub, "2026-11-12T08:40:20+08:00", true, "2026-11-13T08:40:00+08:00"},
		{"daily, the day is the zone's, not UTC's", "daily", "08:40", ub, "2026-11-12T23:30:00Z", false, "2026-11-13T08:40:00+08:00"},
		{"daily, the day is the zone's, behind UTC", "daily", "22:00", ny, "2026-11-13T02:00:00Z", false, "2026-11-12T22:00:00-05:00"},
		{"daily, into the next month", "daily", "08:40", ub, "2026-11-30T09:00:00+08:00", false, "2026-12-01T08:40:00+08:00"},
		{"daily, into the next year", "daily", "08:40", ub, "2026-12-31T09:00:00+08:00", false, "2027-01-01T08:40:00+08:00"},
		{"daily, into a leap day", "daily", "08:40", ub, "2028-02-28T09:00:00+08:00", false, "2028-02-29T08:40:00+08:00"},
		{"daily, past February in a common year", "daily", "08:40", ub, "2027-02-28T09:00:00+08:00", false, "2027-03-01T08:40:00+08:00"},
		{"daily, midnight", "daily", "00:00", ub, "2026-11-12T23:59:59+08:00", false, "2026-11-13T00:00:00+08:00"},

		{"weekdays, Thursday to Friday", "weekdays", "08:40", ub, "2026-11-12T09:00:00+08:00", true, "2026-11-13T08:40:00+08:00"},
		{"weekdays, Friday before its time", "weekdays", "08:40", ub, "2026-11-13T08:00:00+08:00", false, "2026-11-13T08:40:00+08:00"},
		{"weekdays, Friday to Monday", "weekdays", "08:40", ub, "2026-11-13T08:40:20+08:00", true, "2026-11-16T08:40:00+08:00"},
		{"weekdays, Saturday morning to Monday", "weekdays", "08:40", ub, "2026-11-14T07:00:00+08:00", false, "2026-11-16T08:40:00+08:00"},
		{"weekdays, Sunday to Monday", "weekdays", "08:40", ub, "2026-11-15T12:00:00+08:00", false, "2026-11-16T08:40:00+08:00"},

		{"once, not yet run", "once", "08:40", ub, "2026-11-12T09:00:00+08:00", false, "2026-11-13T08:40:00+08:00"},
		{"once, run: not due again", "once", "08:40", ub, "2026-11-13T08:40:20+08:00", true, ""},

		{"weekly, its first time is the next one", "weekly", "08:40", ub, "2026-11-12T08:00:00+08:00", false, "2026-11-12T08:40:00+08:00"},
		{"weekly, a week after it ran", "weekly", "08:40", ub, "2026-11-12T08:40:20+08:00", true, "2026-11-19T08:40:00+08:00"},
		{"weekly, into the next month", "weekly", "08:40", ub, "2026-11-26T08:40:20+08:00", true, "2026-12-03T08:40:00+08:00"},
		{"weekly, into the next year", "weekly", "08:40", ub, "2026-12-31T08:40:20+08:00", true, "2027-01-07T08:40:00+08:00"},

		{"monthly, its first time is the next one", "monthly", "08:40", ub, "2026-11-12T09:00:00+08:00", false, "2026-11-13T08:40:00+08:00"},
		{"monthly, a month after it ran", "monthly", "08:40", ub, "2026-11-12T08:40:20+08:00", true, "2026-12-12T08:40:00+08:00"},
		{"monthly, into the next year", "monthly", "08:40", ub, "2026-12-12T08:40:20+08:00", true, "2027-01-12T08:40:00+08:00"},
		{"monthly, the 31st before a 30-day month", "monthly", "08:40", ub, "2027-03-31T08:40:20+08:00", true, "2027-04-30T08:40:00+08:00"},
		{"monthly, the 31st before February", "monthly", "08:40", ub, "2027-01-31T08:40:20+08:00", true, "2027-02-28T08:40:00+08:00"},
		{"monthly, the 31st before a leap February", "monthly", "08:40", ub, "2028-01-31T08:40:20+08:00", true, "2028-02-29T08:40:00+08:00"},
		{"monthly, the 30th before a 31-day month", "monthly", "08:40", ub, "2027-04-30T08:40:20+08:00", true, "2027-05-30T08:40:00+08:00"},

		// A schedule keeps its wall-clock time across a change of clocks: New
		// York went forward on 8 March 2026 and back on 1 November 2026.
		{"daily, across clocks going forward", "daily", "09:00", ny, "2026-03-07T10:00:00-05:00", false, "2026-03-08T09:00:00-04:00"},
		{"daily, across clocks going back", "daily", "09:00", ny, "2026-10-31T10:00:00-04:00", false, "2026-11-01T09:00:00-05:00"},
		{"weekly, across clocks going forward", "weekly", "09:00", ny, "2026-03-05T09:00:20-05:00", true, "2026-03-12T09:00:00-04:00"},
		{"monthly, across clocks going back", "monthly", "09:00", ny, "2026-10-15T09:00:20-04:00", true, "2026-11-15T09:00:00-05:00"},

		// validSchedule and the table's CHECKs refuse these; a row that holds
		// one anyway still gets a time rather than a panic.
		{"an unknown zone is read as UTC", "daily", "08:40", "Mars/Olympus_Mons", "2026-11-12T08:00:00Z", false, "2026-11-12T08:40:00Z"},
		{"an unreadable time is midnight", "daily", "8.40", ub, "2026-11-12T08:00:00+08:00", false, "2026-11-13T00:00:00+08:00"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			after, err := time.Parse(time.RFC3339, c.after)
			if err != nil {
				t.Fatal(err)
			}
			got := nextRun(c.cadence, c.atTime, c.timezone, after, c.ran)
			if c.want == "" {
				if got != nil {
					t.Fatalf("due again at %s, want never", got.Format(time.RFC3339))
				}
				return
			}
			want, err := time.Parse(time.RFC3339, c.want)
			if err != nil {
				t.Fatal(err)
			}
			if got == nil {
				t.Fatalf("not due again, want %s", c.want)
			}
			if !got.Equal(want) {
				t.Fatalf("due at %s, want %s", got.Format(time.RFC3339), c.want)
			}
			if !got.After(after) {
				t.Fatalf("due at %s, which is not after %s", got.Format(time.RFC3339), c.after)
			}
		})
	}
}

// A monthly schedule made on the 31st runs once in every month of the year.
func TestAMonthlyScheduleMissesNoMonth(t *testing.T) {
	now := time.Date(2027, time.January, 31, 8, 40, 20, 0, time.UTC)
	for i := range 12 {
		next := nextRun("monthly", "08:40", "UTC", now, true)
		if next == nil {
			t.Fatal("a monthly schedule stopped")
		}
		if want := time.Month((int(now.Month()) % 12) + 1); next.Month() != want {
			t.Fatalf("run %d: after %s it is due %s, want a day in %s", i, now.Format(time.DateOnly), next.Format(time.DateOnly), want)
		}
		now = next.Add(20 * time.Second)
	}
}

func TestValidSchedule(t *testing.T) {
	cases := []struct {
		name                              string
		prompt, cadence, atTime, timezone string
		ok                                bool
	}{
		{"a weekday morning", "Тайлан бэлд", "weekdays", "08:40", "Asia/Ulaanbaatar", true},
		{"the last minute of the day", "x", "once", "23:59", "UTC", true},
		{"no task", "  \n ", "daily", "08:40", "UTC", false},
		{"a task too long", strings.Repeat("ө", 20001), "daily", "08:40", "UTC", false},
		{"a task of the longest length", strings.Repeat("ө", 20000), "daily", "08:40", "UTC", true},
		{"an unknown cadence", "x", "hourly", "08:40", "UTC", false},
		{"no cadence", "x", "", "08:40", "UTC", false},
		{"an hour without its zero", "x", "daily", "8:40", "UTC", false},
		{"the 24th hour", "x", "daily", "24:00", "UTC", false},
		{"the 60th minute", "x", "daily", "08:60", "UTC", false},
		{"seconds", "x", "daily", "08:40:00", "UTC", false},
		{"no time", "x", "daily", "", "UTC", false},
		{"an unknown zone", "x", "daily", "08:40", "Mars/Olympus_Mons", false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			err := validSchedule(c.prompt, c.cadence, c.atTime, c.timezone)
			if c.ok && err != nil {
				t.Fatalf("refused: %v", err)
			}
			if !c.ok && !errors.Is(err, errWorkInvalid) {
				t.Fatalf("want it refused as invalid, got %v", err)
			}
		})
	}
}
