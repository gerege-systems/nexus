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

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/chacha20poly1305"
)

// Push is the bell's notifications, sent to the phones a person registered.
//
// It reads the same rows the bell and the mail sweep read
// (registry.notifications, migration 00149): a module calls nexus.Notify and
// nothing else, and a deployment that configures APNs, FCM or WNS gets push
// for every kind at once. Migration 00159 gives each row a push_state, 'pending' when
// written.
//
// Claimed before sent, as the mail is: a process that dies between the claim
// and the send loses that push, and the notification is still on the bell.
//
// iPhones go through APNs (apns.go), Android phones through FCM (fcm.go),
// Windows computers through WNS (wns.go), browsers through Web Push
// (webpush.go); each is on only when configured.

// pushWindow is how old a pending push may be and still go. Older is news the
// person will find on the bell; a phone lighting up for it is noise.
const pushWindow = time.Hour

// Delivery is the sweep.
type Delivery struct {
	db   *pgxpool.Pool
	apns *apnsClient
	// fcm is Android (fcm.go), wns is Windows (wns.go), web is Web Push
	// (webpush.go); any may be nil.
	fcm *fcmClient
	wns *wnsClient
	web *webPushClient
}

// StartDelivery runs the sweep every ten seconds when APNs (APNS_KEY_PATH,
// APNS_KEY_ID, APNS_TEAM_ID), FCM (FCM_SERVICE_ACCOUNT_PATH), WNS
// (WNS_PACKAGE_SID, WNS_SECRET_PATH) or Web Push (WEB_PUSH_VAPID_PRIVATE_KEY,
// WEB_PUSH_SUBJECT) is configured, and logs why not when none is.
func StartDelivery(ctx context.Context, db *pgxpool.Pool) {
	client, err := apnsFromEnv()
	if err != nil {
		slog.Error("push: APNs is misconfigured; phones hear nothing", "error", err)
		client = nil
	}
	android, err := fcmFromEnv()
	if err != nil {
		slog.Error("push: FCM is misconfigured; Android phones hear nothing", "error", err)
		android = nil
	}
	windows, err := wnsFromEnv()
	if err != nil {
		slog.Error("push: WNS is misconfigured; Windows computers hear nothing", "error", err)
		windows = nil
	}
	web, err := webPushFromEnv()
	if err != nil {
		slog.Error("push: Web Push is misconfigured; browsers hear nothing", "error", err)
		web = nil
	}
	if client == nil && android == nil && windows == nil && web == nil {
		slog.Info("push: none of APNs, FCM, WNS or Web Push is configured; notifications stay on the bell")
		return
	}
	d := &Delivery{db: db, apns: client, fcm: android, wns: windows, web: web}
	async.Every(ctx, "notification-push", 10*time.Second, func(ctx context.Context) error {
		_, err := d.SendPending(ctx)
		if err != nil && !errors.Is(err, context.Canceled) {
			slog.Warn("push sweep failed", "error", err)
		}
		return err
	}, async.RunFirst())
}

type pendingPush struct {
	id, userID, kind, title, body, link string
}

// SendPending claims up to fifty pending pushes and sends each to every phone
// and browser its person registered. It returns how many notifications reached at least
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
	// Outcomes are recorded on a context that outlives a shutdown, and
	// whatever was claimed but not attempted goes back to 'pending' on an
	// early return, so a database error or a restart mid-batch does not leave
	// rows 'claimed' for ever.
	recordCtx := context.WithoutCancel(ctx)
	unsent := make(map[string]bool, len(batch)+len(silenced))
	for _, id := range silenced {
		unsent[id] = true
	}
	for _, p := range batch {
		unsent[p.id] = true
	}
	defer d.release(recordCtx, unsent)

	for _, id := range silenced {
		if err := d.record(recordCtx, id, "none"); err != nil {
			return 0, err
		}
		delete(unsent, id)
	}

	sent := 0
	for _, p := range batch {
		if err := ctx.Err(); err != nil {
			return sent, err
		}
		// Attempted from here on: never released, so a push that may have
		// reached a phone is not sent twice (lost beats doubled).
		delete(unsent, p.id)
		state, err := d.deliver(ctx, p)
		if err != nil {
			return sent, err
		}
		if state == "sent" {
			sent++
		}
		if err := d.record(recordCtx, p.id, state); err != nil {
			return sent, err
		}
	}
	return sent, nil
}

// release puts claimed pushes that were never attempted back to 'pending' for
// the next sweep.
func (d *Delivery) release(ctx context.Context, ids map[string]bool) {
	if len(ids) == 0 {
		return
	}
	list := make([]string, 0, len(ids))
	for id := range ids {
		list = append(list, id)
	}
	if _, err := d.db.Exec(ctx, `
		UPDATE registry.notifications SET push_state = 'pending'
		 WHERE id = ANY($1::uuid[]) AND push_state = 'claimed'`, list); err != nil {
		slog.Error("push: could not release unsent claimed pushes", "count", len(list), "error", err)
	}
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
	phones, err := d.deliverAPNs(ctx, p)
	if err != nil {
		return "", err
	}
	androids, err := d.deliverFCM(ctx, p)
	if err != nil {
		return "", err
	}
	computers, err := d.deliverWNS(ctx, p)
	if err != nil {
		return "", err
	}
	browsers, err := d.deliverWeb(ctx, p)
	if err != nil {
		return "", err
	}
	switch {
	case phones == "sent" || androids == "sent" || computers == "sent" || browsers == "sent":
		return "sent", nil
	case phones == "none" && androids == "none" && computers == "none" && browsers == "none":
		return "none", nil
	}
	return "failed", nil
}

// deliverWeb sends one notification to each browser its person subscribed: 'sent', 'none' or 'failed', as
// deliverAPNs. A subscription the push service no longer knows is removed.
func (d *Delivery) deliverWeb(ctx context.Context, p pendingPush) (string, error) {
	if d.web == nil {
		return "none", nil
	}
	rows, err := d.db.Query(ctx, `
		SELECT id::text, endpoint, p256dh, auth FROM registry.web_push_subscriptions WHERE user_id = $1::uuid`, p.userID)
	if err != nil {
		return "", fmt.Errorf("read web push subscriptions: %w", err)
	}
	subs, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (subscription, error) {
		var s subscription
		err := row.Scan(&s.id, &s.endpoint, &s.p256dh, &s.auth)
		return s, err
	})
	if err != nil {
		return "", fmt.Errorf("read web push subscriptions: %w", err)
	}
	if len(subs) == 0 {
		return "none", nil
	}
	payload, err := webPushPayload(p)
	if err != nil {
		slog.Warn("push: could not build a web payload", "notification_id", p.id, "error", err)
		return "failed", nil
	}
	state := "failed"
	for _, s := range subs {
		result, err := d.web.send(ctx, s, payload)
		switch result {
		case webPushSent:
			state = "sent"
			if _, err := d.db.Exec(ctx, `UPDATE registry.web_push_subscriptions SET last_sent_at = now() WHERE id = $1::uuid`, s.id); err != nil {
				return "", fmt.Errorf("record a web push: %w", err)
			}
		case webPushGone:
			slog.Info("push: a browser subscription is gone; removing it", "user_id", p.userID, "reason", err)
			if _, err := d.db.Exec(ctx, `DELETE FROM registry.web_push_subscriptions WHERE id = $1::uuid`, s.id); err != nil {
				return "", fmt.Errorf("remove a dead web push subscription: %w", err)
			}
		default:
			slog.Warn("push: web delivery failed", "notification_id", p.id, "error", err)
		}
	}
	return state, nil
}

// deliverAPNs sends one notification to each phone its person registered.
func (d *Delivery) deliverAPNs(ctx context.Context, p pendingPush) (string, error) {
	if d.apns == nil {
		return "none", nil
	}
	tokens, err := d.tokens(ctx, p.userID, "APNS")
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

// deliverFCM sends one notification to each Android phone its person
// registered: 'sent', 'none' or 'failed', as deliverAPNs.
func (d *Delivery) deliverFCM(ctx context.Context, p pendingPush) (string, error) {
	if d.fcm == nil {
		return "none", nil
	}
	tokens, err := d.tokens(ctx, p.userID, "FCM")
	if err != nil {
		return "", err
	}
	if len(tokens) == 0 {
		return "none", nil
	}
	state := "failed"
	for _, t := range tokens {
		token, err := decryptPushToken(t.ciphertext)
		if err != nil {
			slog.Warn("push: a token does not decrypt", "notification_id", p.id, "error", err)
			continue
		}
		result, err := d.fcm.send(ctx, token, p)
		switch result {
		case fcmSent:
			state = "sent"
		case fcmGone:
			slog.Info("push: an Android token is no longer valid; removing it", "user_id", p.userID, "reason", err)
			if _, err := d.db.Exec(ctx, `DELETE FROM workspace.push_tokens WHERE token_hash = $1`, t.hash); err != nil {
				return "", fmt.Errorf("remove a dead push token: %w", err)
			}
		case fcmMisconfigured:
			// The rest of this person's tokens would be refused the same way.
			d.fcm.reportRefusal(err)
			return state, nil
		default:
			slog.Warn("push: Android delivery failed", "notification_id", p.id, "error", err)
		}
	}
	return state, nil
}

// deliverWNS sends one notification to each Windows computer its person
// registered: 'sent', 'none' or 'failed', as deliverAPNs. A token is the
// channel URI the app got from WNS.
func (d *Delivery) deliverWNS(ctx context.Context, p pendingPush) (string, error) {
	if d.wns == nil {
		return "none", nil
	}
	tokens, err := d.tokens(ctx, p.userID, "WNS")
	if err != nil {
		return "", err
	}
	if len(tokens) == 0 {
		return "none", nil
	}
	state := "failed"
	for _, t := range tokens {
		channel, err := decryptPushToken(t.ciphertext)
		if err != nil {
			slog.Warn("push: a token does not decrypt", "notification_id", p.id, "error", err)
			continue
		}
		result, err := d.wns.send(ctx, channel, p)
		switch result {
		case wnsSent:
			state = "sent"
		case wnsGone:
			slog.Info("push: a Windows channel is no longer valid; removing it", "user_id", p.userID, "reason", err)
			if _, err := d.db.Exec(ctx, `DELETE FROM workspace.push_tokens WHERE token_hash = $1`, t.hash); err != nil {
				return "", fmt.Errorf("remove a dead push token: %w", err)
			}
		case wnsMisconfigured:
			// The rest of this person's channels would be refused the same way.
			d.wns.reportRefusal(err)
			return state, nil
		default:
			slog.Warn("push: Windows delivery failed", "notification_id", p.id, "error", err)
		}
	}
	return state, nil
}

type deviceToken struct{ hash, ciphertext, topic string }

// tokens is every token of one provider the person holds, whichever
// organisation's session registered it: a notification is to the person, not
// to one of their organisations. An APNs token needs its app_id, the topic;
// an FCM token's project is the service account's, and a WNS channel names
// its app itself.
func (d *Delivery) tokens(ctx context.Context, userID, provider string) ([]deviceToken, error) {
	rows, err := d.db.Query(ctx, `
		SELECT token_hash, token_ciphertext, app_id
		  FROM workspace.push_tokens
		 WHERE user_id = $1::uuid AND provider = $2::varchar(32) AND (provider IN ('FCM', 'WNS') OR app_id <> '')`,
		userID, provider)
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
