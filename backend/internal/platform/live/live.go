// Package live tells an open page, the moment it happens, that something it shows has changed — a
// partnership asked, accepted or ended, a message, a notification — so it asks again then, as a social
// app does, instead of on a timer.
//
// The database says what changed (migration 00216: triggers on registry.partnerships, messages,
// conversation_participants and notifications pg_notify the channel "nexus_live" with a topic and the
// users it concerns). One connection per replica LISTENs and hands each event to that user's open
// streams; the page reads them as Server-Sent Events (GET /api/v1/me/live) and reloads what the topic
// names. An event carries no data, only its topic: what the page then reads goes through the API's
// own checks, as any read does.
package live

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
)

// Channel is the Postgres channel the triggers notify.
const Channel = "nexus_live"

// heartbeat keeps the stream open through a proxy's idle timeout (nginx's 60s).
const heartbeat = 25 * time.Second

type event struct {
	Topic string   `json:"t"`
	Users []string `json:"u"`
}

type stream struct {
	user string
	ch   chan string
}

// Hub fans the database's events out to the streams open on this replica.
type Hub struct {
	mu      sync.Mutex
	streams map[string]map[*stream]struct{}
}

// Default is the process's hub.
var Default = &Hub{streams: map[string]map[*stream]struct{}{}}

func (h *Hub) add(s *stream) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.streams[s.user] == nil {
		h.streams[s.user] = map[*stream]struct{}{}
	}
	h.streams[s.user][s] = struct{}{}
}

func (h *Hub) remove(s *stream) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.streams[s.user], s)
	if len(h.streams[s.user]) == 0 {
		delete(h.streams, s.user)
	}
}

// send hands a topic to a user's streams; a stream too far behind skips it (its page reloads on the
// next one, and on reconnecting).
func (h *Hub) send(user, topic string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for s := range h.streams[user] {
		select {
		case s.ch <- topic:
		default:
		}
	}
}

// everyone tells every open stream to read all again (the listener came back after a gap).
func (h *Hub) everyone(topic string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, set := range h.streams {
		for s := range set {
			select {
			case s.ch <- topic:
			default:
			}
		}
	}
}

// dispatch reads one notification's payload.
func (h *Hub) dispatch(payload string) {
	var e event
	if json.Unmarshal([]byte(payload), &e) != nil || e.Topic == "" {
		return
	}
	for _, u := range e.Users {
		h.send(u, e.Topic)
	}
}

// Start LISTENs on db until ctx ends, coming back after a dropped connection; after a gap every open
// page is told to read everything again, as it may have missed something.
func (h *Hub) Start(ctx context.Context, db *pgxpool.Pool) {
	async.Go("live-listen", func() {
		missed := false
		for ctx.Err() == nil {
			if err := h.listen(ctx, db, &missed); err != nil && ctx.Err() == nil {
				slog.Warn("live: listening", "error", err)
				missed = true
				select {
				case <-ctx.Done():
				case <-time.After(3 * time.Second):
				}
			}
		}
	})
}

func (h *Hub) listen(ctx context.Context, db *pgxpool.Pool, missed *bool) error {
	conn, err := db.Acquire(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()
	if _, err := conn.Exec(ctx, "LISTEN "+Channel); err != nil {
		return err
	}
	if *missed {
		h.everyone("all")
		*missed = false
	}
	for {
		n, err := conn.Conn().WaitForNotification(ctx)
		if err != nil {
			// The connection is in an unknown state: not back to the pool.
			_ = conn.Conn().Close(context.Background())
			return err
		}
		h.dispatch(n.Payload)
	}
}

// Handler is GET /me/live for the signed-in user: a Server-Sent Events stream of topics
// ("partners", "messages", "notifications", "all"), each the name of what to read again.
func (h *Hub) Handler(user func(*http.Request) (string, bool)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := user(r)
		if !ok {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		rc := http.NewResponseController(w)
		// Open for as long as the page is: not the server's write deadline.
		_ = rc.SetWriteDeadline(time.Time{})
		hd := w.Header()
		hd.Set("Content-Type", "text/event-stream")
		hd.Set("Cache-Control", "no-cache, no-transform")
		hd.Set("Connection", "keep-alive")
		// nginx passes it through as it comes, not buffered.
		hd.Set("X-Accel-Buffering", "no")
		w.WriteHeader(http.StatusOK)
		s := &stream{user: id, ch: make(chan string, 16)}
		h.add(s)
		defer h.remove(s)
		if _, err := fmt.Fprint(w, "retry: 3000\n: open\n\n"); err != nil || rc.Flush() != nil {
			return
		}
		tick := time.NewTicker(heartbeat)
		defer tick.Stop()
		for {
			var err error
			select {
			case <-r.Context().Done():
				return
			case topic := <-s.ch:
				_, err = fmt.Fprintf(w, "event: %s\ndata: {}\n\n", topic)
			case <-tick.C:
				_, err = fmt.Fprint(w, ": ping\n\n")
			}
			if err != nil || rc.Flush() != nil {
				return
			}
		}
	}
}
