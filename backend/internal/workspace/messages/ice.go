/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages

import (
	"crypto/hmac"
	"crypto/sha1" // #nosec G505 -- coturn's TURN REST API fixes HMAC-SHA1; HMAC does not rest on SHA-1's collision resistance
	"encoding/base64"
	"net/http"
	"os"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// iceTTL is how long a TURN credential works. Long enough for a call or a big
// transfer to set up; the page asks again for the next one.
const iceTTL = 10 * time.Minute

// iceRegion is one of our own coturn hosts (docs/MESSAGES_P2P.md). TLSPort is where
// it answers turns:, 443 unless the host shares its address with a web server.
type iceRegion struct{ Name, Host, TLSPort string }

// iceRegions reads MESSAGES_ICE_REGIONS, "ub=turn-ub.example.net,fra=turn-fra.example.net:5349".
// Unset, or no MESSAGES_TURN_SECRET: no ICE servers, and peers connect only where they
// can reach each other directly. Never a third party's STUN.
func iceRegions() ([]iceRegion, string) {
	secret := strings.TrimSpace(os.Getenv("MESSAGES_TURN_SECRET"))
	var out []iceRegion
	for _, item := range strings.Split(os.Getenv("MESSAGES_ICE_REGIONS"), ",") {
		name, host, ok := strings.Cut(strings.TrimSpace(item), "=")
		name, host = strings.TrimSpace(name), strings.TrimSpace(host)
		host, port, hasPort := strings.Cut(host, ":")
		if n, err := strconv.Atoi(port); hasPort && (err != nil || n < 1 || n > 65535) {
			continue
		} else if !hasPort {
			port = "443"
		}
		if ok && name != "" && host != "" && len(name) <= 16 {
			out = append(out, iceRegion{name, host, port})
		}
	}
	if secret == "" {
		return nil, ""
	}
	return out, secret
}

// turnCredential is coturn's TURN REST API (use-auth-secret): the username is
// "<expiry unix>:<user>", the password base64(HMAC-SHA1(secret, username)).
func turnCredential(secret, user string, now time.Time) (string, string) {
	username := strconv.FormatInt(now.Add(iceTTL).Unix(), 10) + ":" + user
	mac := hmac.New(sha1.New, []byte(secret))
	mac.Write([]byte(username))
	return username, base64.StdEncoding.EncodeToString(mac.Sum(nil))
}

type iceServers struct {
	Region     string   `json:"region"`
	URLs       []string `json:"urls"`
	Username   string   `json:"username"`
	Credential string   `json:"credential"`
}

// handleICE is GET /messages/ice: every region's STUN/TURN with a short-lived
// credential. The page measures each region and uses the nearest ones. TLS on
// 443 is for networks that let nothing else out; a host behind a shared address names its own port.
func (s *Store) handleICE(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	regions, secret := iceRegions()
	username, credential := turnCredential(secret, claims.UserID, time.Now())
	out := make([]iceServers, 0, len(regions))
	for _, region := range regions {
		h := region.Host
		out = append(out, iceServers{
			Region: region.Name,
			URLs: []string{
				"stun:" + h + ":3478",
				"turn:" + h + ":3478?transport=udp",
				"turn:" + h + ":3478?transport=tcp",
				"turns:" + h + ":" + region.TLSPort + "?transport=tcp",
			},
			Username:   username,
			Credential: credential,
		})
	}
	w.Header().Set("Cache-Control", "no-store")
	httpx.JSON(w, http.StatusOK, map[string]any{"regions": out, "ttl": int(iceTTL.Seconds())})
}

// handleICEReport is POST /messages/ice/report: what the page could gather against
// each region — the best candidate type and how long the server took to answer —
// and whether its NAT maps a socket to one public port for every server. Phase 0's
// measurement: how many people get a direct path, and from where.
func (s *Store) handleICEReport(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		Regions []struct {
			Region string  `json:"region"`
			Best   string  `json:"best"`
			RTTMs  float64 `json:"rtt_ms"`
		} `json:"regions"`
		NAT string `json:"nat"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<12); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	regions, _ := iceRegions()
	// Label values from a closed set only: a region we run, a candidate type WebRTC names.
	ok := len(body.Regions) > 0 && len(body.Regions) <= len(regions) &&
		slices.Contains([]string{"open", "symmetric", "unknown"}, body.NAT)
	for _, g := range body.Regions {
		known := slices.ContainsFunc(regions, func(c iceRegion) bool { return c.Name == g.Region })
		ok = ok && known && slices.Contains([]string{"host", "srflx", "relay", "none"}, g.Best) &&
			g.RTTMs >= 0 && g.RTTMs <= 60_000
	}
	if !ok {
		httpx.Error(w, http.StatusBadRequest, "bad request")
		return
	}
	for _, g := range body.Regions {
		telemetry.RecordICEProbe(g.Region, g.Best, g.RTTMs/1000)
	}
	telemetry.RecordICENAT(body.NAT)
	w.WriteHeader(http.StatusNoContent)
}
