/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The two «Work» routes with no session in front of them: a page read by its
 * link, and the Telegram bot's webhook. Each is its own gate, so what each
 * refuses is tested here, through the package's real route table — a route
 * this file mounted for itself would say nothing about which ones are public.
 *
 * Nothing here needs a database. The pool is a closed one: whatever reaches it
 * answers 500, so a 404 or a 200 is known to have been decided before it.
 */

package person_test

import (
	"bytes"
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"sync"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

const (
	sharedPagePath      = "/api/v1/pages/"
	telegramWebhookPath = "/api/v1/channels/telegram/webhook"
	telegramSecretName  = "X-Telegram-Bot-Api-Secret-Token"
	notFoundBody        = `{"error":"not found"}`
)

// workRouter is the package's own route table behind a stand-in for the
// session gate: a request naming a person in X-Test-User is that person, and
// one naming nobody is refused, as a request without a session is.
func workRouter(store *person.Store) chi.Router {
	r := chi.NewRouter()
	store.Routes(r, func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			userID := r.Header.Get("X-Test-User")
			if userID == "" {
				http.Error(w, "gated", http.StatusUnauthorized)
				return
			}
			ctx := nexus.WithPersonScope(nexus.WithUser(r.Context(), nexus.UserClaims{UserID: userID}))
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	})
	return r
}

// workDo sends one request; headers are name, value pairs.
func workDo(t *testing.T, h http.Handler, method, path, userID, body string, headers ...string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	if userID != "" {
		req.Header.Set("X-Test-User", userID)
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

// workAnswer reads an answer of the status it must have.
func workAnswer[T any](t *testing.T, rec *httptest.ResponseRecorder, status int) T {
	t.Helper()
	if rec.Code != status {
		t.Fatalf("answered %d %s, want %d", rec.Code, rec.Body, status)
	}
	var answer T
	if err := json.Unmarshal(rec.Body.Bytes(), &answer); err != nil {
		t.Fatalf("%v: %s", err, rec.Body)
	}
	return answer
}

// closedPool is a database that answers nothing: every query fails at once,
// without a connection ever being tried.
func closedPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	pool, err := pgxpool.New(context.Background(), "postgres://nobody@127.0.0.1:1/nothing")
	if err != nil {
		t.Fatal(err)
	}
	pool.Close()
	return pool
}

// telegramBot stands in for api.telegram.org and keeps what the bot was told
// to say.
type telegramBot struct {
	mu   sync.Mutex
	said []telegramSaid
}

type telegramSaid struct{ Path, Chat, Text string }

func fakeTelegram(t *testing.T, token string) *telegramBot {
	t.Helper()
	bot := &telegramBot{}
	srv := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		var message struct {
			Chat string `json:"chat_id"`
			Text string `json:"text"`
		}
		_ = json.NewDecoder(r.Body).Decode(&message)
		bot.mu.Lock()
		defer bot.mu.Unlock()
		bot.said = append(bot.said, telegramSaid{Path: r.URL.Path, Chat: message.Chat, Text: message.Text})
	}))
	t.Cleanup(srv.Close)
	t.Cleanup(person.UseTelegramAPI(srv.URL))
	t.Setenv("TELEGRAM_BOT_TOKEN", token)
	return bot
}

// take answers what was said since it was last asked.
func (b *telegramBot) take() []telegramSaid {
	b.mu.Lock()
	defer b.mu.Unlock()
	said := b.said
	b.said = nil
	return said
}

func telegramMessage(chat int64, username, text string) string {
	update, _ := json.Marshal(map[string]any{
		"update_id": 1,
		"message": map[string]any{
			"text": text,
			"chat": map[string]any{"id": chat},
			"from": map[string]any{"first_name": "Бат", "username": username},
		},
	})
	return string(update)
}

// Every route under /me is behind the gate, and the two this file is about are
// not: they answer for themselves.
func TestTheSharedPageAndTheWebhookAreTheWorkRoutesWithoutASession(t *testing.T) {
	t.Setenv("TELEGRAM_WEBHOOK_SECRET", "a-secret")
	router := workRouter(person.New(closedPool(t)))
	parameter := regexp.MustCompile(`\{[^}]+\}`)
	gated := 0
	err := chi.Walk(router, func(method, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
		if !strings.HasPrefix(route, "/api/v1/me/") {
			return nil
		}
		gated++
		rec := workDo(t, router, method, parameter.ReplaceAllString(route, "00000000-0000-0000-0000-000000000000"), "", "")
		if rec.Code != http.StatusUnauthorized {
			t.Errorf("%s %s answered %d without a session", method, route, rec.Code)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if gated == 0 {
		t.Fatal("no route under /api/v1/me was found: the walk reads the table wrongly")
	}

	if rec := workDo(t, router, http.MethodGet, sharedPagePath+"too-short", "", ""); rec.Code != http.StatusNotFound || strings.TrimSpace(rec.Body.String()) != notFoundBody {
		t.Fatalf("a shared page's own refusal: %d %s", rec.Code, rec.Body)
	}
	if rec := workDo(t, router, http.MethodPost, telegramWebhookPath, "", "{}"); rec.Code != http.StatusNotFound || strings.TrimSpace(rec.Body.String()) != notFoundBody {
		t.Fatalf("the webhook's own refusal: %d %s", rec.Code, rec.Body)
	}
}

// A link is 16 to 64 characters; anything else is refused before the database
// is asked, and a database that fails is not «no such page».
func TestASharedPageLinkIsCheckedBeforeItIsLookedUp(t *testing.T) {
	router := workRouter(person.New(closedPool(t)))
	cases := []struct {
		name   string
		token  string
		status int
		body   string
	}{
		{"one character", "x", http.StatusNotFound, notFoundBody},
		{"fifteen characters", strings.Repeat("a", 15), http.StatusNotFound, notFoundBody},
		{"sixty-five characters", strings.Repeat("a", 65), http.StatusNotFound, notFoundBody},
		{"far too long", strings.Repeat("a", 5000), http.StatusNotFound, notFoundBody},
		{"sixteen characters are looked up", strings.Repeat("a", 16), http.StatusInternalServerError, `{"error":"failed to read the page"}`},
		{"sixty-four characters are looked up", strings.Repeat("a", 64), http.StatusInternalServerError, `{"error":"failed to read the page"}`},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			rec := workDo(t, router, http.MethodGet, sharedPagePath+c.token, "", "")
			if rec.Code != c.status || strings.TrimSpace(rec.Body.String()) != c.body {
				t.Fatalf("answered %d %s, want %d %s", rec.Code, rec.Body, c.status, c.body)
			}
		})
	}
}

// The webhook is public, so its secret is the whole of who may call it. A
// wrong one is answered as a route that is not there, and nothing is read.
func TestTheTelegramWebhookNeedsItsSecret(t *testing.T) {
	const secret = "Webhook-Secret-0123456789"
	router := workRouter(person.New(closedPool(t)))
	update := telegramMessage(1001, "bat", "/start ABCDEFGH")
	cases := []struct {
		name       string
		configured string
		headers    []string
		path       string
		status     int
	}{
		{"not set up, and no secret sent", "", nil, telegramWebhookPath, http.StatusNotFound},
		{"not set up, and an empty secret sent", "", []string{telegramSecretName, ""}, telegramWebhookPath, http.StatusNotFound},
		{"not set up, and some secret sent", "", []string{telegramSecretName, secret}, telegramWebhookPath, http.StatusNotFound},
		{"no secret sent", secret, nil, telegramWebhookPath, http.StatusNotFound},
		{"an empty secret", secret, []string{telegramSecretName, ""}, telegramWebhookPath, http.StatusNotFound},
		{"another secret", secret, []string{telegramSecretName, "Webhook-Secret-9876543210"}, telegramWebhookPath, http.StatusNotFound},
		{"the start of the secret", secret, []string{telegramSecretName, secret[:len(secret)-1]}, telegramWebhookPath, http.StatusNotFound},
		{"the secret and more", secret, []string{telegramSecretName, secret + "0"}, telegramWebhookPath, http.StatusNotFound},
		{"the secret in another case", secret, []string{telegramSecretName, strings.ToLower(secret)}, telegramWebhookPath, http.StatusNotFound},
		{"the secret as a bearer token", secret, []string{"Authorization", "Bearer " + secret}, telegramWebhookPath, http.StatusNotFound},
		{"the secret in the address", secret, nil, telegramWebhookPath + "?secret_token=" + secret, http.StatusNotFound},
		// The same update with the secret reaches the database, which is closed:
		// the refusals above were the secret's doing, not the update's.
		{"the secret", secret, []string{telegramSecretName, secret}, telegramWebhookPath, http.StatusInternalServerError},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			t.Setenv("TELEGRAM_WEBHOOK_SECRET", c.configured)
			rec := workDo(t, router, http.MethodPost, c.path, "", update, c.headers...)
			if rec.Code != c.status {
				t.Fatalf("answered %d %s, want %d", rec.Code, rec.Body, c.status)
			}
			if c.status == http.StatusNotFound && strings.TrimSpace(rec.Body.String()) != notFoundBody {
				t.Fatalf("a refusal said more than a missing route does: %s", rec.Body)
			}
		})
	}
}

// Telegram delivers again whatever is not answered 2xx. An update that cannot
// be read, or that has no text, would be the same the second time: it is
// answered 200 and nothing is asked of the database or said in the chat.
func TestTheTelegramWebhookAcceptsWhatItCannotRead(t *testing.T) {
	const secret = "Webhook-Secret-0123456789"
	t.Setenv("TELEGRAM_WEBHOOK_SECRET", secret)
	bot := fakeTelegram(t, "1:bot-token")
	router := workRouter(person.New(closedPool(t)))
	cases := []struct{ name, body string }{
		{"nothing", ""},
		{"not JSON", "{not json"},
		{"cut short", `{"message":{"text":"/start ABCDEFGH"`},
		{"an array", `[]`},
		{"a string", `"/start ABCDEFGH"`},
		{"two values", telegramMessage(1001, "bat", "one") + telegramMessage(1001, "bat", "two")},
		{"an update of another kind", `{"update_id":1,"edited_message":{"text":"x","chat":{"id":1001}}}`},
		{"no message", `{"update_id":1,"message":null}`},
		{"a message without text", `{"update_id":1,"message":{"chat":{"id":1001},"photo":[]}}`},
		{"a message of spaces", telegramMessage(1001, "bat", " \n\t ")},
		{"text that is not a string", `{"message":{"text":{"a":1},"chat":{"id":1001}}}`},
		{"a chat that is not a number", `{"message":{"text":"x","chat":{"id":"1001; DROP TABLE"}}}`},
		{"larger than an update is", `{"message":{"text":"` + strings.Repeat("a", 70<<10) + `","chat":{"id":1001}}}`},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			rec := workDo(t, router, http.MethodPost, telegramWebhookPath, "", c.body, telegramSecretName, secret)
			if rec.Code != http.StatusOK || rec.Body.Len() != 0 {
				t.Fatalf("answered %d %q, want an empty 200", rec.Code, rec.Body)
			}
			if said := bot.take(); len(said) != 0 {
				t.Fatalf("the bot answered an update it could not read: %+v", said)
			}
		})
	}
}

// A database that fails is not a wrong code and not an unknown chat. The
// webhook used to tell the person their code was wrong, or say nothing and
// answer 200, and Telegram never sent the update again. Now it is a 500 with
// its cause in the log — and the log names neither the chat nor any secret.
func TestTheTelegramWebhookSaysWhenTheDatabaseFails(t *testing.T) {
	const (
		secret = "Webhook-Secret-0123456789"
		token  = "424242:bot-token-AAAA"
		chat   = int64(5550001234)
	)
	t.Setenv("TELEGRAM_WEBHOOK_SECRET", secret)
	bot := fakeTelegram(t, token)
	router := workRouter(person.New(closedPool(t)))
	cases := []struct{ name, text, body string }{
		{"pairing", "/start ABCDEFGH", `{"error":"failed to pair the channel"}`},
		{"a message", "Тайлан бэлд", `{"error":"failed to read the channel"}`},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			var logged bytes.Buffer
			previous := slog.Default()
			slog.SetDefault(slog.New(slog.NewJSONHandler(&logged, nil)))
			defer slog.SetDefault(previous)

			rec := workDo(t, router, http.MethodPost, telegramWebhookPath, "", telegramMessage(chat, "bat", c.text), telegramSecretName, secret)

			if rec.Code != http.StatusInternalServerError || strings.TrimSpace(rec.Body.String()) != c.body {
				t.Fatalf("answered %d %s, want 500 %s", rec.Code, rec.Body, c.body)
			}
			if said := bot.take(); len(said) != 0 {
				t.Fatalf("the bot blamed the person for our failure: %+v", said)
			}
			if got := strings.Count(logged.String(), "closed pool"); got != 1 {
				t.Fatalf("want the cause logged once, got %d: %s", got, &logged)
			}
			for _, private := range []string{secret, token, "5550001234", "ABCDEFGH", "Тайлан", "bat"} {
				if strings.Contains(logged.String(), private) {
					t.Fatalf("the log holds %q: %s", private, &logged)
				}
			}
		})
	}
}
