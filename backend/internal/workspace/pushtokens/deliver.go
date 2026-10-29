/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package pushtokens

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/async"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/chacha20poly1305"
)

// Push is the bell's notifications, sent to the phones a person registered.
//
// It reads the same rows the bell and the mail sweep read
// (registry.notifications, migration 00149): a module calls nexus.Notify and
// nothing else, and a deployment that configures APNs gets push for every kind
// at once. Migration 00159 gives each row a push_state, 'pending' when
// written.
//
// Claimed before sent, as the mail is: a process that dies between the claim
// and the send loses that push, and the notification is still on the bell.
//
// ponytail: APNs only. FCM tokens are registered and stay 'none'; Android
// development is paused (2026-10-23) and nothing has asked for it yet.

// pushWindow is how old a pending push may be and still go. Older is news the
// person will find on the bell; a phone lighting up for it is noise.
const pushWindow = time.Hour

// Delivery is the sweep.
type Delivery struct {
	db   *pgxpool.Pool
	apns *apnsClient
}

// StartDelivery runs the sweep every ten seconds when APNs is configured
// (APNS_KEY_PATH, APNS_KEY_ID, APNS_TEAM_ID) and logs why not when it is not.
func StartDelivery(ctx context.Context, db *pgxpool.Pool) {
	client, err := apnsFromEnv()
	if err != nil {
		slog.Error("push: APNs is misconfigured; notifications stay on the bell", "error", err)
		return
	}
	if client == nil {
		slog.Info("push: APNs is not configured; notifications stay on the bell")
		return
	}
	d := &Delivery{db: db, apns: client}
	async.Go("notification-push", func() {
		ticker := time.NewTicker(10 * time.Second)
		defer ticker.Stop()
		for {
			if _, err := d.SendPending(ctx); err != nil && !errors.Is(err, context.Canceled) {
				slog.Warn("push sweep failed", "error", err)
			}
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
			}
		}
	})
}

type pendingPush struct {
	id, userID, kind, title, body, link string
}

// SendPending claims up to fifty pending pushes and sends each to every APNs
// token its person holds. It returns how many notifications reached at least
// one phone.
func (d *Delivery) SendPending(ctx context.Context) (int, error) {
	// A person whose account is being deleted has been signed out everywhere;
	// their phone hears nothing more from it.
	rows, err := d.db.Query(ctx, `
		WITH claimed AS (
		    UPDATE registry.notifications SET push_state = 'claimed'
		     WHERE id IN (SELECT id FROM registry.notifications
		                   WHERE push_state = 'pending' AND created_at > NOW() - make_interval(secs => $1)
		                   ORDER BY created_at
		                   LIMIT 50
		                   FOR UPDATE SKIP LOCKED)
		    RETURNING id, user_id, kind, title, body, link)
		SELECT c.id::text, c.user_id::text, c.kind,
		       coalesce(c.title->>nullif(u.locale, ''), c.title->>'mn'),
		       coalesce(c.body->>nullif(u.locale, ''), c.body->>'mn'),
		       c.link, u.deletion_scheduled_at IS NOT NULL
		  FROM claimed c JOIN registry.users u ON u.id = c.user_id`,
		pushWindow.Seconds())
	if err != nil {
		return 0, fmt.Errorf("claim pending pushes: %w", err)
	}
	var batch []pendingPush
	var silenced []string
	for rows.Next() {
		var p pendingPush
		var leaving bool
		if err := rows.Scan(&p.id, &p.userID, &p.kind, &p.title, &p.body, &p.link, &leaving); err != nil {
			rows.Close()
			return 0, err
		}
		if leaving {
			silenced = append(silenced, p.id)
			continue
		}
		batch = append(batch, p)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return 0, err
	}
	for _, id := range silenced {
		if err := d.record(ctx, id, "none"); err != nil {
			return 0, err
		}
	}

	sent := 0
	for _, p := range batch {
		state, err := d.deliver(ctx, p)
		if err != nil {
			return sent, err
		}
		if state == "sent" {
			sent++
		}
		if err := d.record(ctx, p.id, state); err != nil {
			return sent, err
		}
	}
	return sent, nil
}

func (d *Delivery) record(ctx context.Context, id, state string) error {
	if _, err := d.db.Exec(ctx, `
		UPDATE registry.notifications
		   SET push_state = $2::varchar, push_sent_at = CASE WHEN $2::varchar = 'sent' THEN NOW() END
		 WHERE id = $1::uuid`, id, state); err != nil {
		return fmt.Errorf("record a push: %w", err)
	}
	return nil
}

// deliver sends one notification to each of its person's phones: 'sent' when
// any took it, 'none' when the person has none, 'failed' otherwise. An error
// is the database's; a phone's refusal is a state.
func (d *Delivery) deliver(ctx context.Context, p pendingPush) (string, error) {
	tokens, err := d.tokens(ctx, p.userID)
	if err != nil {
		return "", err
	}
	if len(tokens) == 0 {
		return "none", nil
	}
	payload, err := pushPayload(p)
	if err != nil {
		slog.Warn("push: could not build a payload", "notification_id", p.id, "error", err)
		return "failed", nil
	}
	state := "failed"
	for _, t := range tokens {
		token, err := decryptPushToken(t.ciphertext)
		if err != nil {
			slog.Warn("push: a token does not decrypt", "notification_id", p.id, "error", err)
			continue
		}
		result, err := d.apns.send(ctx, token, t.topic, p.id, payload)
		switch result {
		case apnsSent:
			state = "sent"
		case apnsGone:
			slog.Info("push: a token is no longer valid; removing it", "user_id", p.userID, "reason", err)
			if _, err := d.db.Exec(ctx, `DELETE FROM workspace.push_tokens WHERE token_hash = $1`, t.hash); err != nil {
				return "", fmt.Errorf("remove a dead push token: %w", err)
			}
		default:
			slog.Warn("push: delivery failed", "notification_id", p.id, "error", err)
		}
	}
	return state, nil
}

type deviceToken struct{ hash, ciphertext, topic string }

// tokens is every APNs token the person holds, whichever organisation's
// session registered it: a notification is to the person, not to one of
// their organisations.
func (d *Delivery) tokens(ctx context.Context, userID string) ([]deviceToken, error) {
	rows, err := d.db.Query(ctx, `
		SELECT token_hash, token_ciphertext, app_id
		  FROM workspace.push_tokens
		 WHERE user_id = $1::uuid AND provider = 'APNS' AND app_id <> ''`, userID)
	if err != nil {
		return nil, fmt.Errorf("read push tokens: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (deviceToken, error) {
		var t deviceToken
		err := row.Scan(&t.hash, &t.ciphertext, &t.topic)
		return t, err
	})
}

// pushPayload is the APNs body. The phone routes on kind and link
// (native-apps PushRouting.swift); both are the notification's own.
func pushPayload(p pendingPush) ([]byte, error) {
	payload := map[string]any{
		"aps": map[string]any{
			"alert":     map[string]string{"title": p.title, "body": p.body},
			"sound":     "default",
			"thread-id": p.kind,
		},
		"kind": p.kind,
	}
	if p.link != "" {
		payload["link"] = p.link
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}
	// APNs refuses an alert payload over 4 KB. A body that long is cut, not
	// dropped: the full text is on the bell.
	if len(body) > 4096 {
		cut := []rune(p.body)
		for len(body) > 4096 && len(cut) > 0 {
			cut = cut[:len(cut)*3/4]
			payload["aps"].(map[string]any)["alert"] = map[string]string{"title": p.title, "body": string(cut) + "…"}
			if body, err = json.Marshal(payload); err != nil {
				return nil, err
			}
		}
	}
	return body, nil
}

func decryptPushToken(ciphertext string) (string, error) {
	key, err := base64.StdEncoding.DecodeString(os.Getenv("PUSH_TOKEN_ENCRYPTION_KEY"))
	if err != nil || len(key) != chacha20poly1305.KeySize {
		return "", errors.New("push token encryption key is missing or invalid")
	}
	raw, err := base64.StdEncoding.DecodeString(ciphertext)
	if err != nil {
		return "", err
	}
	aead, _ := chacha20poly1305.NewX(key)
	if len(raw) < aead.NonceSize() {
		return "", errors.New("push token ciphertext is too short")
	}
	plain, err := aead.Open(nil, raw[:aead.NonceSize()], raw[aead.NonceSize():], nil)
	return string(plain), err
}
