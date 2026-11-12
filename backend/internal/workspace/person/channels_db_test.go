/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Work»'s Telegram channel (channels.go) from the code to the task: a chat is
 * nobody's until it sends a code its person was shown, a code is good once and
 * for a day, and from then on what the chat says is a task of that person's.
 */

package person_test

import (
	"context"
	"net/http"
	"strconv"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
)

func TestATelegramChatIsTiedByItsCodeAndThenKeepsTasks(t *testing.T) {
	const (
		secret = "Webhook-Secret-0123456789"
		token  = "424242:bot-token-AAAA"
	)
	pool := openPool(t)
	// A person's number is random and their own: it stands in for the chat's.
	chat, userID := seedPerson(t, pool)
	t.Setenv("TELEGRAM_WEBHOOK_SECRET", secret)
	t.Setenv("PUBLIC_ORIGIN", "https://nexus.example/")
	bot := fakeTelegram(t, token)
	store := person.New(pool)
	router := workRouter(store)
	ctx := context.Background()

	// send is one update from Telegram; it answers what the bot said back.
	send := func(from int64, text string) string {
		t.Helper()
		rec := workDo(t, router, http.MethodPost, telegramWebhookPath, "", telegramMessage(from, "bat", text), telegramSecretName, secret)
		if rec.Code != http.StatusOK {
			t.Fatalf("%q answered %d %s", text, rec.Code, rec.Body)
		}
		said := bot.take()
		if len(said) != 1 || said[0].Path != "/bot"+token+"/sendMessage" || said[0].Chat != strconv.FormatInt(from, 10) {
			t.Fatalf("%q: the bot said %+v", text, said)
		}
		return said[0].Text
	}
	pair := func() person.Channel {
		t.Helper()
		return workAnswer[person.Channel](t, workDo(t, router, http.MethodPost, "/api/v1/me/channels/telegram", userID, ""), http.StatusCreated)
	}
	channel := func() person.Channel {
		t.Helper()
		list := workAnswer[struct {
			Items []person.Channel `json:"items"`
		}](t, workDo(t, router, http.MethodGet, "/api/v1/me/channels", userID, ""), http.StatusOK)
		if len(list.Items) != 1 {
			t.Fatalf("the person's channels: %+v", list.Items)
		}
		return list.Items[0]
	}
	tasks := func() []person.Task {
		t.Helper()
		list, err := store.Tasks(ctx, userID)
		if err != nil {
			t.Fatal(err)
		}
		return list
	}

	if rec := workDo(t, router, http.MethodGet, "/api/v1/me/channels", userID, ""); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"items":[]`) {
		t.Fatalf("no channel yet: %d %s", rec.Code, rec.Body)
	}

	made := pair()
	if made.Status != "pairing" || made.PairCode == nil || len(*made.PairCode) != 8 {
		t.Fatalf("a channel being tied: %+v", made)
	}
	code := *made.PairCode

	// A chat nobody tied is told so, and what it said is kept nowhere.
	if said := send(chat, "Тайлан бэлд"); !strings.Contains(said, "холбогдоогүй") {
		t.Fatalf("an untied chat was told: %s", said)
	}
	// Zero is not a character a code is made of.
	if said := send(chat, "/start 00000000"); !strings.Contains(said, "Код буруу") {
		t.Fatalf("a wrong code was told: %s", said)
	}
	if said := send(chat, "/start"); !strings.Contains(said, "Код буруу") {
		t.Fatalf("no code was told: %s", said)
	}
	if got := channel(); got.Status != "pairing" || len(tasks()) != 0 {
		t.Fatalf("after wrong codes: %+v, %d tasks", got, len(tasks()))
	}

	// A code is good for a day.
	if _, err := pool.Exec(ctx, `UPDATE registry.person_channels SET created_at = now() - interval '2 days' WHERE id = $1`, made.ID); err != nil {
		t.Fatal(err)
	}
	if said := send(chat, "/start "+code); !strings.Contains(said, "Код буруу") {
		t.Fatalf("a code two days old was told: %s", said)
	}
	// And a new one starts its own day: the row is the same one.
	again := pair()
	if again.ID != made.ID || again.PairCode == nil || *again.PairCode == code {
		t.Fatalf("a second code: %+v after %+v", again, made)
	}
	code = *again.PairCode

	// The code ties the chat, typed in whichever case.
	if said := send(chat, "/start "+strings.ToLower(code)); !strings.Contains(said, "Холбогдлоо") {
		t.Fatalf("the code was told: %s", said)
	}
	if got := channel(); got.Status != "connected" || got.PairCode != nil || got.DisplayName != "@bat" || got.ConnectedAt == nil {
		t.Fatalf("a tied channel: %+v", got)
	}
	// It is spent: a second chat does not get in with it.
	if said := send(chat+1, "/start "+code); !strings.Contains(said, "Код буруу") {
		t.Fatalf("a spent code was told: %s", said)
	}
	if said := send(chat+1, "Тайлан бэлд"); !strings.Contains(said, "холбогдоогүй") {
		t.Fatalf("the second chat was told: %s", said)
	}
	if len(tasks()) != 0 {
		t.Fatalf("a chat that is not the person's kept a task: %+v", tasks())
	}

	// What the tied chat says is a task of its person's, and the bot links it.
	said := send(chat, "Тайлан бэлд\nэнэ сарынхыг")
	kept := tasks()
	if len(kept) != 1 || kept[0].Title != "Тайлан бэлд" || kept[0].Origin != "person" {
		t.Fatalf("the task: %+v", kept)
	}
	if want := "Ажил хадгалагдлаа: Тайлан бэлд\nhttps://nexus.example/work/t/" + kept[0].ID; said != want {
		t.Fatalf("the bot said %q, want %q", said, want)
	}

	// Disconnected, the chat is nobody's again.
	if rec := workDo(t, router, http.MethodDelete, "/api/v1/me/channels/telegram", userID, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("disconnect: %d %s", rec.Code, rec.Body)
	}
	if said := send(chat, "Өөр нэг ажил"); !strings.Contains(said, "холбогдоогүй") || len(tasks()) != 1 {
		t.Fatalf("after disconnecting: %s, %d tasks", said, len(tasks()))
	}
}
