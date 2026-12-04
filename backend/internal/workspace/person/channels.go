/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Work»'s message channels: a person reaches their Nexus from a messenger.
 * Telegram first. The person asks for a code here, sends it to the
 * deployment's bot (`/start <code>`), and the bot's webhook ties the chat to
 * them. From then on a message to the bot becomes a task (origin 'person'),
 * and the bot answers that it was kept, with the link to it.
 *
 * Configured by TELEGRAM_BOT_USERNAME (the link the page shows),
 * TELEGRAM_BOT_TOKEN (to answer in the chat) and TELEGRAM_WEBHOOK_SECRET (the
 * secret_token the webhook was registered with; without it the webhook
 * answers 404). Without them the page says the channel is not set up.
 */

package person

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

// Channel is one messenger a person has tied, or is tying, to their Nexus.
type Channel struct {
	ID          string     `json:"id"`
	Kind        string     `json:"kind"`
	Status      string     `json:"status"`
	PairCode    *string    `json:"pair_code"`
	DisplayName string     `json:"display_name"`
	ConnectedAt *time.Time `json:"connected_at"`
}

// channelSetup is what the page needs to show a channel: whether the
// deployment has it, and the bot's address.
func channelSetup() map[string]any {
	user := strings.TrimPrefix(os.Getenv("TELEGRAM_BOT_USERNAME"), "@")
	return map[string]any{
		"telegram": map[string]any{
			"available": user != "" && os.Getenv("TELEGRAM_WEBHOOK_SECRET") != "",
			"bot":       user,
		},
	}
}

// HandleChannels lists the person's channels and what the deployment offers (GET).
func (s *Store) HandleChannels(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	rows, err := s.db.Query(r.Context(),
		`SELECT id::text, kind, status, pair_code, display_name, connected_at FROM registry.person_channels WHERE user_id = $1`, userID)
	if err != nil {
		workFailure(w, r, err, "read the channels")
		return
	}
	// CollectRows reports a stream that failed partway; a bare rows.Next() loop
	// reads that as a clean end and shows a short list as the whole one.
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Channel, error) {
		var c Channel
		err := row.Scan(&c.ID, &c.Kind, &c.Status, &c.PairCode, &c.DisplayName, &c.ConnectedAt)
		return c, err
	})
	if err != nil {
		workFailure(w, r, err, "read the channels")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"items": list, "setup": channelSetup()})
}

// HandleChannel starts pairing (POST, a fresh code) or disconnects (DELETE)
// the channel of {kind}.
func (s *Store) HandleChannel(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	kind := chi.URLParam(r, "kind")
	if kind != "telegram" {
		httpx.Error(w, http.StatusNotFound, "not found")
		return
	}
	if r.Method == http.MethodDelete {
		if _, err := s.db.Exec(r.Context(), `DELETE FROM registry.person_channels WHERE user_id = $1 AND kind = $2`, userID, kind); err != nil {
			workFailure(w, r, err, "disconnect the channel")
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	var c Channel
	// created_at moves with the code: the webhook takes a code for a day from
	// it, and the row is the person's one row for this kind — left alone, a
	// code asked for a day after the first was refused as expired.
	err := s.db.QueryRow(r.Context(),
		`INSERT INTO registry.person_channels (user_id, kind, status, pair_code) VALUES ($1, $2, 'pairing', $3)
		 ON CONFLICT (user_id, kind) DO UPDATE SET status = 'pairing', pair_code = excluded.pair_code, external_id = NULL, connected_at = NULL,
		        created_at = now()
		 RETURNING id::text, kind, status, pair_code, display_name, connected_at`, userID, kind, pairCode()).
		Scan(&c.ID, &c.Kind, &c.Status, &c.PairCode, &c.DisplayName, &c.ConnectedAt)
	if err != nil {
		workFailure(w, r, err, "start the channel")
		return
	}
	httpx.JSON(w, http.StatusCreated, c)
}

type telegramUpdate struct {
	Message *struct {
		Text string `json:"text"`
		Chat struct {
			ID int64 `json:"id"`
		} `json:"chat"`
		From struct {
			FirstName string `json:"first_name"`
			Username  string `json:"username"`
		} `json:"from"`
	} `json:"message"`
}

// HandleTelegramWebhook is the bot's webhook. `/start <code>` ties the chat;
// any other text from a tied chat becomes a task.
//
// Telegram delivers an update again when it is answered anything but 2xx. So
// what a second delivery cannot change is answered 200, and a failure of ours
// is answered 500: the update comes back once the database does.
func (s *Store) HandleTelegramWebhook(w http.ResponseWriter, r *http.Request) {
	secret := os.Getenv("TELEGRAM_WEBHOOK_SECRET")
	got := r.Header.Get("X-Telegram-Bot-Api-Secret-Token")
	if secret == "" || subtle.ConstantTimeCompare([]byte(secret), []byte(got)) != 1 {
		httpx.Error(w, http.StatusNotFound, "not found")
		return
	}
	var u telegramUpdate
	// An update that cannot be read, or has no text, would read the same again.
	if httpx.DecodeLimited(r, &u, 64<<10) != nil || u.Message == nil || strings.TrimSpace(u.Message.Text) == "" {
		w.WriteHeader(http.StatusOK)
		return
	}
	chat := strconv.FormatInt(u.Message.Chat.ID, 10)
	text := strings.TrimSpace(u.Message.Text)
	ctx := r.Context()
	if code, found := strings.CutPrefix(text, "/start"); found {
		code = strings.ToUpper(strings.TrimSpace(code))
		name := strings.TrimSpace(u.Message.From.FirstName)
		if u.Message.From.Username != "" {
			name = "@" + u.Message.From.Username
		}
		tag, err := s.db.Exec(ctx,
			`UPDATE registry.person_channels SET status = 'connected', external_id = $2, display_name = $3, pair_code = NULL, connected_at = now()
			  WHERE kind = 'telegram' AND status = 'pairing' AND pair_code = $1 AND created_at > now() - interval '1 day'`,
			code, chat, name)
		if err != nil {
			// Not «wrong code»: the code was never looked at.
			httpx.ServerError(w, r, err, "failed to pair the channel")
			return
		}
		if tag.RowsAffected() == 1 {
			telegramSay(ctx, chat, "Холбогдлоо. Одоо эндээс Nexus-д даалгавар өгч болно. / Connected — send me a task.")
		} else {
			telegramSay(ctx, chat, "Код буруу эсвэл хугацаа нь дууссан. Nexus Work → Мессеж суваг-аас шинэ код аваарай.")
		}
		w.WriteHeader(http.StatusOK)
		return
	}
	var userID string
	err := s.db.QueryRow(ctx,
		`SELECT user_id::text FROM registry.person_channels WHERE kind = 'telegram' AND status = 'connected' AND external_id = $1`, chat).
		Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		telegramSay(ctx, chat, "Энэ чат Nexus-тэй холбогдоогүй байна. Nexus Work → Мессеж суваг-аас код аваад /start <код> гэж илгээнэ үү.")
		w.WriteHeader(http.StatusOK)
		return
	} else if err != nil {
		httpx.ServerError(w, r, err, "failed to read the channel")
		return
	}
	task, err := s.CreateTask(ctx, userID, text)
	if errors.Is(err, errTaskInvalid) {
		// Text no task can hold would be refused again: nothing to deliver twice.
		w.WriteHeader(http.StatusOK)
		return
	} else if err != nil {
		httpx.ServerError(w, r, err, "failed to keep the task")
		return
	}
	telegramSay(ctx, chat, "Ажил хадгалагдлаа: "+task.Title+"\n"+publicOrigin()+"/work/t/"+task.ID)
	w.WriteHeader(http.StatusOK)
}

func publicOrigin() string {
	return config.WebOrigin()
}

// telegramAPI is where the bot answers; a test points it at its own server.
var telegramAPI = "https://api.telegram.org"

// telegramSay answers in a chat, when the deployment has the bot's token, and
// waits on Telegram for at most five seconds. Best effort: what the update
// asked for is done by now, so a failure to say so is logged and never fails
// the webhook — answered 500, Telegram would deliver the update again and the
// task would be kept twice.
func telegramSay(ctx context.Context, chat, text string) {
	token := os.Getenv("TELEGRAM_BOT_TOKEN")
	if token == "" {
		return
	}
	err := telegramSend(ctx, token, chat, text)
	// A *url.Error quotes the address it was sent to, and that address holds
	// the bot's token: only its cause is logged.
	var quoted *url.Error
	if errors.As(err, &quoted) {
		err = quoted.Err
	}
	if err != nil {
		slog.WarnContext(ctx, "the telegram bot did not answer", "error", err)
	}
}

func telegramSend(ctx context.Context, token, chat, text string) error {
	body, err := json.Marshal(map[string]any{"chat_id": chat, "text": text})
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, telegramAPI+"/bot"+token+"/sendMessage", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	// The body is not read: only whether Telegram took the message matters.
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("telegram answered %d", resp.StatusCode)
	}
	return nil
}
