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
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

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
	defer rows.Close()
	list := []Channel{}
	for rows.Next() {
		var c Channel
		if err := rows.Scan(&c.ID, &c.Kind, &c.Status, &c.PairCode, &c.DisplayName, &c.ConnectedAt); err != nil {
			workFailure(w, r, err, "read the channels")
			return
		}
		list = append(list, c)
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
	err := s.db.QueryRow(r.Context(),
		`INSERT INTO registry.person_channels (user_id, kind, status, pair_code) VALUES ($1, $2, 'pairing', $3)
		 ON CONFLICT (user_id, kind) DO UPDATE SET status = 'pairing', pair_code = excluded.pair_code, external_id = NULL, connected_at = NULL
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
func (s *Store) HandleTelegramWebhook(w http.ResponseWriter, r *http.Request) {
	secret := os.Getenv("TELEGRAM_WEBHOOK_SECRET")
	got := r.Header.Get("X-Telegram-Bot-Api-Secret-Token")
	if secret == "" || subtle.ConstantTimeCompare([]byte(secret), []byte(got)) != 1 {
		httpx.Error(w, http.StatusNotFound, "not found")
		return
	}
	var u telegramUpdate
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
		if err == nil && tag.RowsAffected() == 1 {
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
		w.WriteHeader(http.StatusOK)
		return
	}
	task, err := s.CreateTask(ctx, userID, text)
	if err == nil {
		telegramSay(ctx, chat, "Ажил хадгалагдлаа: "+task.Title+"\n"+publicOrigin()+"/work/t/"+task.ID)
	}
	w.WriteHeader(http.StatusOK)
}

func publicOrigin() string {
	return strings.TrimRight(os.Getenv("PUBLIC_ORIGIN"), "/")
}

// telegramSay answers in a chat, when the deployment has the bot's token.
// Best effort: the webhook's answer does not wait on Telegram.
func telegramSay(ctx context.Context, chat, text string) {
	token := os.Getenv("TELEGRAM_BOT_TOKEN")
	if token == "" {
		return
	}
	body, _ := json.Marshal(map[string]any{"chat_id": chat, "text": text})
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.telegram.org/bot"+token+"/sendMessage", bytes.NewReader(body))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	if resp, err := http.DefaultClient.Do(req); err == nil {
		_ = resp.Body.Close()
	}
}
