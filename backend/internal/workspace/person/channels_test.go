/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"bytes"
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// The bot's token is part of the address it answers at, and an error from the
// HTTP client quotes that address. A failure to answer is logged — it used to
// be dropped — and the log holds neither the token nor the chat.
func TestTheBotNotAnsweringIsLoggedWithoutItsToken(t *testing.T) {
	const (
		token = "424242:bot-token-AAAA"
		chat  = "5550001234"
	)
	refusing := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusForbidden)
	}))
	defer refusing.Close()
	gone := httptest.NewServer(http.NotFoundHandler())
	gone.Close()

	cases := []struct {
		name    string
		token   string
		address string
		logged  string // empty: nothing is logged
	}{
		{"Telegram refuses", token, refusing.URL, "telegram answered 403"},
		{"Telegram is not reached", token, gone.URL, "connect"},
		{"an address that cannot be read", token, "http://[::1", "missing ']'"},
		{"no token: the bot is not set up", "", refusing.URL, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			t.Setenv("TELEGRAM_BOT_TOKEN", c.token)
			before := telegramAPI
			telegramAPI = c.address
			defer func() { telegramAPI = before }()

			var logged bytes.Buffer
			previous := slog.Default()
			slog.SetDefault(slog.New(slog.NewJSONHandler(&logged, nil)))
			defer slog.SetDefault(previous)

			telegramSay(context.Background(), chat, "Ажил хадгалагдлаа")

			if c.logged == "" {
				if logged.Len() != 0 {
					t.Fatalf("logged: %s", &logged)
				}
				return
			}
			if strings.Count(logged.String(), "the telegram bot did not answer") != 1 || !strings.Contains(logged.String(), c.logged) {
				t.Fatalf("want one line saying %q, got: %s", c.logged, &logged)
			}
			for _, private := range []string{token, "bot-token", chat, "sendMessage", "Ажил"} {
				if strings.Contains(logged.String(), private) {
					t.Fatalf("the log holds %q: %s", private, &logged)
				}
			}
		})
	}
}
