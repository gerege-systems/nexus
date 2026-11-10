/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The console's port to Gerege ID, adapted from the workspace's client.
 * Here because this is the one package that names both planes: the operator
 * plane declares what it asks (operator.EIDGateway), the workspace plane owns
 * the client, and neither imports the other.
 */

package server

import (
	"context"
	"errors"
	"net/url"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/people"
	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	kerneleid "github.com/gerege-systems/nexus/backend/internal/platform/eid"
	coreeid "github.com/gerege-systems/nexus/backend/internal/platform/eid/rp"
	workspace "github.com/gerege-systems/nexus/backend/internal/server/app"
	"github.com/gerege-systems/nexus/backend/internal/workspace/accounts"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eid"
)

type eidGateway struct {
	svc *eid.EIDService
	// provision makes an approving operator a platform person
	// (workspace.Service.ProvisionEIDPersonForOperator).
	provision func(context.Context, *eid.EIDIdentity) (string, error)
}

// consoleEID is nil only without an e-ID service; whether the QR door is
// offered is Ready's, asked each time, because the relying party may be set
// from the console after boot (operator.HandleEIDAvailable).
func consoleEID(svc *eid.EIDService, provision func(context.Context, *eid.EIDIdentity) (string, error)) operator.EIDGateway {
	if svc == nil {
		return nil
	}
	return eidGateway{svc: svc, provision: provision}
}

func (g eidGateway) Ready() bool { return g.svc.QRReady() }

// Mock reports the mock e-ID rail, which approves any QR a developer approves
// (operator.HandleEIDAvailable offers the console's dev sign-in on it).
func (g eidGateway) Mock() bool { return g.svc.Mode() == "mock" }

// ApproveMock approves a mock session (operator.HandleEIDMockApprove).
func (g eidGateway) ApproveMock(sessionID string) bool { return g.svc.ApproveMock(sessionID) }

func (g eidGateway) StartQR(ctx context.Context, back operator.EIDReturn) (*operator.EIDStart, error) {
	callback, err := consoleCallback(g.svc, back)
	if err != nil {
		return nil, err
	}
	started, err := g.svc.StartDeviceLink(ctx, callback)
	if err != nil {
		return nil, err
	}
	return &operator.EIDStart{
		SessionID: started.SessionID, DeviceLinkURL: started.DeviceLinkURL, DeviceLink: started.DeviceLink,
		VerificationCode: started.VerificationCode, ExpiresAt: started.ExpiresAt,
		QRRefresh: started.QRRefresh, Mock: started.Mock,
	}, nil
}

// consoleCallback is where the e-ID app returns a console opened on a phone.
//
// A desktop's console sends no callback: the phone that approves has nowhere
// to send the browser back to. Nor does any console under legacy links, whose
// one static link serves a phone without one. Under v3 a same-device link
// exists only for a session with a callback, so a console on a phone asks for
// one — and it is the deployment's registered return page
// (PUBLIC_ORIGIN/auth/eid/callback, the host the CA lists for this relying
// party), marked `to=cp` so that page sends the return on to the console's
// own /cp/eid/callback, where the flow cookie and the note live.
func consoleCallback(svc *eid.EIDService, back operator.EIDReturn) (string, error) {
	if !back.SameDevice || !svc.SameDeviceReturns() {
		return "", nil
	}
	query := url.Values{"to": {"cp"}}
	if key, value, ok := strings.Cut(back.Browser, "="); ok && operator.BrowserReturnHint.MatchString(back.Browser) {
		query.Set(key, value)
	}
	return eid.CallbackURL(query)
}

func (g eidGateway) QRLink(ctx context.Context, sessionID string) (string, error) {
	link, err := g.svc.QRLink(ctx, sessionID)
	if errors.Is(err, coreeid.ErrNoDeviceLink) {
		return "", operator.ErrNoQRCode
	}
	return link, err
}

func (g eidGateway) Poll(ctx context.Context, sessionID, verifier string) (*operator.EIDResult, error) {
	if verifier != "" && !coreeid.ValidUserChallengeVerifier(verifier) {
		return nil, operator.ErrInvalidReturn
	}
	result, err := g.svc.Poll(ctx, sessionID)
	if err != nil {
		return nil, err
	}
	out := &operator.EIDResult{State: result.State}
	// Admissible, not a field that used to be a constant true: an approval
	// whose signature did not verify opens no operator session (see
	// eid.EIDService.Admissible).
	if id := result.Identity; id != nil && g.svc.Admissible(id) {
		// The same subject the tenant plane files under person_etsi, so one
		// person is one identifier on both planes.
		subject := strings.TrimSpace(id.CivilID)
		if subject == "" {
			subject = strings.TrimSpace(id.RegNumber)
		}
		out.Subject, out.Verified = kerneleid.PersonEtsi(subject), subject != ""
		out.ReturnMismatch = verifier != "" && !coreeid.UserChallengeMatches(verifier, id.UserChallenge)
		out.Name = strings.TrimSpace(id.LastName + " " + id.FirstName)
		out.RegNumber = strings.TrimSpace(id.RegNumber)
		if g.provision != nil {
			// Off the operator role: registry.users and the e-ID link are the
			// platform's to write, and the console calls this only once the
			// approval is accepted as the signed-in operator's own.
			out.Provision = func(ctx context.Context) (string, error) { return g.provision(dbguard.OnPlatformPath(ctx), id) }
		}
	}
	return out, nil
}

// preRegisterPerson lends the console the workspace plane's pre-registration,
// on the platform path (the operator role cannot write registry.users' e-ID
// rows), with the workspace's refusals in the console's words.
func preRegisterPerson(plane *workspace.Service) func(context.Context, string, string, string) (string, bool, error) {
	return func(ctx context.Context, regNumber, name, email string) (string, bool, error) {
		userID, existed, err := plane.PreRegisterEIDPerson(dbguard.OnPlatformPath(ctx), regNumber, name, email)
		switch {
		case errors.Is(err, accounts.ErrInvalidRegNumber):
			err = people.ErrInvalidRegNumber
		case errors.Is(err, accounts.ErrPreRegisterName):
			err = people.ErrNameRequired
		case errors.Is(err, accounts.ErrPreRegisterEmail):
			err = people.ErrInvalidEmail
		case errors.Is(err, accounts.ErrPreRegisterEmailIn):
			err = people.ErrEmailTaken
		}
		return userID, existed, err
	}
}
