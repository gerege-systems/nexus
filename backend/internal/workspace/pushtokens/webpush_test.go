/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package pushtokens

import (
	"crypto/ecdh"
	"crypto/ecdsa"
	"crypto/sha256"
	"encoding/json"
	"math/big"
	"strings"
	"testing"
	"time"
)

func mustB64(t *testing.T, s string) []byte {
	t.Helper()
	b, err := b64.DecodeString(s)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

// RFC 8291, Appendix A: the same keys and salt give the same message, byte for byte.
func TestTheMessageIsRFC8291s(t *testing.T) {
	asPrivate, err := ecdh.P256().NewPrivateKey(mustB64(t, "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"))
	if err != nil {
		t.Fatal(err)
	}
	got, err := encrypt([]byte("When I grow up, I want to be a watermelon"),
		mustB64(t, "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"),
		mustB64(t, "BTBZMqHH6r4Tts7J_aSIgg"), asPrivate, mustB64(t, "DGv6ra1nlYgDCS1FRnbzlw"))
	if err != nil {
		t.Fatal(err)
	}
	want := "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN"
	if b64.EncodeToString(got) != want {
		t.Fatalf("not RFC 8291's message:\n got %s\nwant %s", b64.EncodeToString(got), want)
	}
}

// A subscription only ever names a browser's push service: the sweep posts to it.
func TestASubscriptionPointsOnlyAtAPushService(t *testing.T) {
	for _, ok := range []string{
		"https://fcm.googleapis.com/fcm/send/abc",
		"https://updates.push.services.mozilla.com/wpush/v2/abc",
		"https://web.push.apple.com/QGuQyavXutnMUDLHZ",
		"https://wns2-par02p.notify.windows.com/w/?token=abc",
	} {
		if !validEndpoint(ok) {
			t.Errorf("refused %s", ok)
		}
	}
	for _, bad := range []string{
		"http://fcm.googleapis.com/fcm/send/abc",
		"https://fcm.googleapis.com.evil.mn/x",
		"https://evil.mn/fcm.googleapis.com",
		"https://169.254.169.254/latest",
		"https://user@fcm.googleapis.com/x",
		"https://fcm.googleapis.com:8443/x",
		"https://localhost/x",
	} {
		if validEndpoint(bad) {
			t.Errorf("took %s", bad)
		}
	}
}

// The VAPID header is a JWT for the push service's origin, signed with the deployment's key.
func TestTheVAPIDHeaderIsSignedForThePushService(t *testing.T) {
	t.Setenv("WEB_PUSH_VAPID_PRIVATE_KEY", "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")
	t.Setenv("WEB_PUSH_SUBJECT", "mailto:push@gerege.mn")
	c, err := webPushFromEnv()
	if err != nil || c == nil {
		t.Fatalf("%v %v", c, err)
	}
	h, err := c.vapid("https://fcm.googleapis.com/fcm/send/abc", time.Unix(1_800_000_000, 0))
	if err != nil {
		t.Fatal(err)
	}
	token, key, ok := strings.Cut(strings.TrimPrefix(h, "vapid t="), ", k=")
	if !ok || key != b64.EncodeToString(c.public) {
		t.Fatalf("header %q", h)
	}
	parts := strings.Split(token, ".")
	var claims map[string]any
	if err := json.Unmarshal(mustB64(t, parts[1]), &claims); err != nil || claims["aud"] != "https://fcm.googleapis.com" || claims["sub"] != "mailto:push@gerege.mn" {
		t.Fatalf("claims %v %v", claims, err)
	}
	sig := mustB64(t, parts[2])
	digest := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	if !ecdsa.Verify(&c.key.PublicKey, digest[:], new(big.Int).SetBytes(sig[:32]), new(big.Int).SetBytes(sig[32:])) {
		t.Fatal("the signature does not verify")
	}
}

// Configured halfway is a mistake said out loud, not a silent off.
func TestWebPushIsOffOrWhole(t *testing.T) {
	t.Setenv("WEB_PUSH_VAPID_PRIVATE_KEY", "")
	t.Setenv("WEB_PUSH_SUBJECT", "")
	if c, err := webPushFromEnv(); c != nil || err != nil {
		t.Fatalf("unset: %v %v", c, err)
	}
	t.Setenv("WEB_PUSH_SUBJECT", "push@gerege.mn")
	if _, err := webPushFromEnv(); err == nil {
		t.Fatal("a subject that is not mailto:/https: was taken")
	}
}

// A long body is cut, not the notification dropped.
func TestTheWebPayloadFitsThePushServices(t *testing.T) {
	body, err := webPushPayload(pendingPush{id: "1", kind: "k", title: "Гарчиг", body: strings.Repeat("үг ", 3000), link: "/home"})
	if err != nil || len(body) > 3000 || !strings.Contains(string(body), `"link":"/home"`) {
		t.Fatalf("%d bytes, %v", len(body), err)
	}
}
