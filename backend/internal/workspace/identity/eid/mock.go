/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package eid

import (
	"fmt"
	"os"
	"strings"
	"time"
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
