/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package eid

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"time"

	coreeid "github.com/gerege-systems/nexus/backend/internal/platform/eid/rp"
)

// mockApproveAfter is how long a mock session waits before it reads as
// approved: 1.5s, or EID_MOCK_APPROVE_AFTER (a Go duration, e.g. 60s) to keep
// the QR code on screen while a sign-in page is looked at locally.
func mockApproveAfter() time.Duration {
	if d, err := time.ParseDuration(os.Getenv("EID_MOCK_APPROVE_AFTER")); err == nil && d > 0 {
		return d
	}
	return 1500 * time.Millisecond
}

type mockSession struct {
	created  time.Time
	identity EIDIdentity
}

func (s *EIDService) startMock(nationalID string, deviceLink bool) *StartResult {
	if nationalID == "" {
		nationalID = "AA90010111"
	}
	sessionID := fmt.Sprintf("mock-%d", time.Now().UnixNano())
	s.mockMu.Lock()
	s.mockSessions[sessionID] = mockSession{created: s.clock(), identity: EIDIdentity{CivilID: "CID-" + nationalID, RegNumber: nationalID, FirstName: "Баталгаажсан", LastName: "Иргэн", Email: strings.ToLower(nationalID) + "@eidmongolia.mn", AuthMethod: AuthMethodPKISignature, VerifiedStatus: true, AuthenticatedAt: time.Now()}}
	s.mockMu.Unlock()
	link := ""
	if deviceLink {
		link = sessionID
	}
	return &StartResult{SessionID: sessionID, DeviceLinkURL: link, VerificationCode: "2026", ExpiresAt: time.Now().Add(2 * time.Minute).Format(time.RFC3339)}
}

// mockPerson answers the person reads for the mock rail's citizen, so the
// profile's eID screens and the "open your organisation" list have something to
// show in local development. Everything else goes to the client it wraps; on
// the mock rail nothing else is asked of it.
type mockPerson struct{ coreeid.Client }

var mockPersonRecords = map[string]string{
	"summary": `{"personEtsi":"mock-etsi","firstName":"Баталгаажсан","lastName":"Иргэн",
		"certificates":{"valid":1,"revoked":0,"expired":0,"suspended":0,"total":1},
		"activity":{"authentication":1,"signature":0},"devicesActive":1,"devicesTotal":1,"representationCount":1}`,
	"certificates": `{"certificates":[{"documentNumber":"MOCK0001","type":"AUTHENTICATION","serialNumber":"01",
		"certificateLevel":"QUALIFIED","status":"VALID","notBefore":"2026-01-01T00:00:00Z","notAfter":"2031-01-01T00:00:00Z",
		"issuerDn":"CN=Mock eID CA"}]}`,
	"devices": `{"devices":[{"deviceId":"mock-device","documentNumber":"MOCK0001","platform":"ios",
		"enrolledAt":"2026-01-01T00:00:00Z","active":true}]}`,
	"activity": `{"counts":{"authentication":1,"signature":0},"sessions":[{"flow":"authentication","outcome":"OK",
		"rpName":"Gerege Nexus (mock)","timestamp":"2026-01-01T00:00:00Z"}],"total":1,"limit":20,"offset":0}`,
	"children":        `{"children":[]}`,
	"representations": `{"representations":[{"orgEtsi":"mock-org","orgRegister":"0000000","orgName":"Mock ХХК","role":"Захирал","rightType":"ADMIN","source":"mock","validFrom":"2026-01-01T00:00:00Z"}]}`,
}

func (mockPerson) PersonPKI(_ context.Context, resource, _, _ string) (json.RawMessage, int, error) {
	body, ok := mockPersonRecords[resource]
	if !ok {
		return nil, 0, fmt.Errorf("%w %q", coreeid.ErrUnknownPersonResource, resource)
	}
	return json.RawMessage(body), 200, nil
}

func (mockPerson) Representations(context.Context, string) ([]coreeid.Representation, error) {
	from := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	return []coreeid.Representation{{OrgEtsi: "mock-org", OrgRegister: "0000000", OrgName: "Mock ХХК", Role: "Захирал", RightType: "ADMIN", ValidFrom: &from}}, nil
}
