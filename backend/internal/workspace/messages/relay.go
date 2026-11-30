/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// The temporary relay (docs/MESSAGES_P2P.md, phase 3): a file the sender could not hand over P2P in
// time goes, encrypted by the sender, to an S3-compatible bucket (our Garage) for a while. Browsers
// PUT and GET it with presigned URLs, so not a byte passes through this server; the bucket's own
// lifecycle rule removes what nobody fetched.

// relayLink is how long a presigned URL works.
const relayLink = time.Hour

type relayStore struct {
	endpoint                      *url.URL // https://relay.example.net, path-style
	bucket, region, keyID, secret string
	ttl                           time.Duration
}

// relayConfig reads MESSAGES_RELAY_*; nil when the relay is not set up.
func relayConfig() *relayStore {
	get := func(k string) string { return strings.TrimSpace(os.Getenv(k)) }
	u, err := url.Parse(get("MESSAGES_RELAY_ENDPOINT"))
	if err != nil || u.Scheme == "" || u.Host == "" || get("MESSAGES_RELAY_BUCKET") == "" ||
		get("MESSAGES_RELAY_KEY_ID") == "" || get("MESSAGES_RELAY_SECRET") == "" {
		return nil
	}
	days, err := strconv.Atoi(get("MESSAGES_RELAY_TTL_DAYS"))
	if err != nil || days <= 0 {
		days = 7
	}
	region := get("MESSAGES_RELAY_REGION")
	if region == "" {
		region = "garage"
	}
	return &relayStore{endpoint: u, bucket: get("MESSAGES_RELAY_BUCKET"), region: region,
		keyID: get("MESSAGES_RELAY_KEY_ID"), secret: get("MESSAGES_RELAY_SECRET"), ttl: time.Duration(min(days, 30)) * 24 * time.Hour}
}

func hmacSHA256(key []byte, data string) []byte {
	m := hmac.New(sha256.New, key)
	m.Write([]byte(data))
	return m.Sum(nil)
}

// presign is AWS Signature V4 in the query string, unsigned payload: the URL alone lets its holder
// do method on the one object, until expires.
func (r *relayStore) presign(method, object string, expires time.Duration, now time.Time) string {
	now = now.UTC()
	date, stamp := now.Format("20060102"), now.Format("20060102T150405Z")
	scope := date + "/" + r.region + "/s3/aws4_request"
	path := strings.TrimSuffix(r.endpoint.Path, "/") + "/" + r.bucket + "/" + object
	q := url.Values{}
	q.Set("X-Amz-Algorithm", "AWS4-HMAC-SHA256")
	q.Set("X-Amz-Credential", r.keyID+"/"+scope)
	q.Set("X-Amz-Date", stamp)
	q.Set("X-Amz-Expires", strconv.Itoa(int(expires.Seconds())))
	q.Set("X-Amz-SignedHeaders", "host")
	// url.Values.Encode sorts by key and escapes as SigV4 wants, but for the space.
	query := strings.ReplaceAll(q.Encode(), "+", "%20")
	canonical := strings.Join([]string{method, (&url.URL{Path: path}).EscapedPath(), query,
		"host:" + r.endpoint.Host + "\n", "host", "UNSIGNED-PAYLOAD"}, "\n")
	sum := sha256.Sum256([]byte(canonical))
	toSign := strings.Join([]string{"AWS4-HMAC-SHA256", stamp, scope, hex.EncodeToString(sum[:])}, "\n")
	key := hmacSHA256([]byte("AWS4"+r.secret), date)
	for _, part := range []string{r.region, "s3", "aws4_request"} {
		key = hmacSHA256(key, part)
	}
	sig := hex.EncodeToString(hmacSHA256(key, toSign))
	return r.endpoint.Scheme + "://" + r.endpoint.Host + (&url.URL{Path: path}).EscapedPath() + "?" + query + "&X-Amz-Signature=" + sig
}

// remove deletes an object now (everyone has it). A failure is the lifecycle rule's to finish.
func (r *relayStore) remove(ctx context.Context, object string) {
	// The host is the operator's MESSAGES_RELAY_ENDPOINT and the object two UUIDs relayIDs checked.
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete, r.presign(http.MethodDelete, object, time.Minute, time.Now()), nil) // #nosec G704 -- see above
	if err == nil {
		var res *http.Response
		if res, err = http.DefaultClient.Do(req); err == nil { // #nosec G704 -- see above
			_ = res.Body.Close()
			if res.StatusCode >= 300 {
				err = errors.New(res.Status)
			}
		}
	}
	if err != nil {
		slog.WarnContext(ctx, "messages: relay delete", "object", object, "error", err)
	}
}

func relayObject(conversation, attachment string) string { return conversation + "/" + attachment }

func relayIDs(w http.ResponseWriter, r *http.Request) (string, string, bool) {
	c, a := chi.URLParam(r, "id"), strings.ToLower(chi.URLParam(r, "aid"))
	if uuid.Validate(c) != nil || uuid.Validate(a) != nil {
		httpx.Error(w, http.StatusBadRequest, "bad request")
		return "", "", false
	}
	return c, a, true
}

// handleRelayPut is POST …/attachments/{aid}/relay: the sender asks where to put their file; 201
// {url, expires_at}. 404 unless it is a file this user sent in this conversation; 503 without a relay.
func (s *Store) handleRelayPut(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	c, a, ok := relayIDs(w, r)
	if !ok {
		return
	}
	relay := relayConfig()
	if relay == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "no relay")
		return
	}
	var until time.Time
	if err := s.db.QueryRow(r.Context(), `SELECT registry.relay_attachment($1::uuid, $2::uuid, $3::interval)`,
		c, a, relay.ttl.String()).Scan(&until); err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"url": relay.presign(http.MethodPut, relayObject(c, a), relayLink, time.Now()),
		"expires_at": until.UTC().Format(time.RFC3339)})
}

// handleRelayGet is GET …/attachments/{aid}/relay: a party's link to the relayed file, 404 when there is none.
func (s *Store) handleRelayGet(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	c, a, ok := relayIDs(w, r)
	if !ok {
		return
	}
	relay := relayConfig()
	var until *time.Time
	if relay != nil {
		if err := s.db.QueryRow(r.Context(), `SELECT registry.relayed_attachment($1::uuid, $2::uuid)`, c, a).Scan(&until); err != nil {
			fail(w, r, err)
			return
		}
	}
	if until == nil {
		httpx.Error(w, http.StatusNotFound, "not on the relay")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	httpx.JSON(w, http.StatusOK, map[string]any{"url": relay.presign(http.MethodGet, relayObject(c, a), min(relayLink, time.Until(*until)), time.Now())})
}

// handleHeld is POST …/attachments/{aid}/held: this party holds the file now and gives it to the others
// (phase 4); once every other party holds it, a relay copy goes at once.
func (s *Store) handleHeld(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	c, a, ok := relayIDs(w, r)
	if !ok {
		return
	}
	var done bool
	if err := s.db.QueryRow(r.Context(), `SELECT registry.attachment_held($1::uuid, $2::uuid)`, c, a).Scan(&done); err != nil {
		fail(w, r, err)
		return
	}
	if relay := relayConfig(); done && relay != nil {
		relay.remove(r.Context(), relayObject(c, a))
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleHolders is GET …/attachments/{aid}/holders: the peers of this conversation who hold the file,
// most recent first, for a receiver whose sender is away. {"peers": [...]}.
func (s *Store) handleHolders(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	c, a, ok := relayIDs(w, r)
	if !ok {
		return
	}
	rows, err := s.db.Query(r.Context(), `SELECT user_id::text FROM registry.attachment_holders_of($1::uuid, $2::uuid)`, c, a)
	if err != nil {
		fail(w, r, err)
		return
	}
	defer rows.Close()
	peers := []string{}
	for rows.Next() {
		var user string
		if err := rows.Scan(&user); err != nil {
			fail(w, r, err)
			return
		}
		peers = append(peers, PeerOf(c, user))
	}
	if err := rows.Err(); err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"peers": peers})
}
