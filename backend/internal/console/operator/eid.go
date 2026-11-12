/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * e-ID on the console: a second way in, and the link that makes it one.
 *
 * The console's sign-in is a password and an authenticator code. e-ID's
 * approval on the phone is a PKI signature behind a PIN — something held and
 * something known — so an operator who has linked their e-ID may scan a QR code
 * instead. Linking is the only way an account acquires that door: nobody is
 * provisioned by e-ID, and an e-ID the console has never seen is refused the way
 * an unknown address is.
 *
 * The plane does not import e-ID's client (planes_test.go). What it needs is two
 * questions — start a QR session, what became of it — and those are the port
 * below; pkg/host adapts the workspace's client to it.
 */

package operator

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"regexp"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	eidflow "github.com/gerege-systems/nexus/backend/internal/platform/eid/flow"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// EIDStart is a QR session as the screen draws it.
type EIDStart struct {
	SessionID        string `json:"session_id"`
	DeviceLinkURL    string `json:"device_link_url,omitempty"`
	VerificationCode string `json:"verification_code"`
	ExpiresAt        string `json:"expires_at,omitempty"`
	// DeviceLink is the same-device https link, for a console opened on the
	// phone that holds the e-ID app. Under v3 links it exists only for a start
	// that asked for a same-device return (EIDReturn): the CA opens a
	// same-device link only for a session with a callback.
	DeviceLink string `json:"device_link,omitempty"`
	// QRRefresh says DeviceLinkURL is the first frame of a v3 QR code, redrawn
	// every second from /session/eid/qr.
	QRRefresh bool `json:"qr_refresh,omitempty"`
	// Mock is the mock rail outside production, where the screen offers
	// «Dev нэвтрэх» (HandleEIDMockApprove).
	Mock bool `json:"mock,omitempty"`
}

// EIDResult is what became of a session. Subject is the person's ETSI
// identifier (PNOMN-…), set only once State is COMPLETE and verified.
type EIDResult struct {
	State    string `json:"state"`
	Subject  string `json:"-"`
	Verified bool   `json:"-"`
	// ReturnMismatch says the poll carried a userChallengeVerifier that is not
	// the preimage of the challenge the approving device signed: a return
	// from somewhere other than this approval.
	ReturnMismatch bool `json:"-"`
	// Provision makes the approving person a platform person (registry.users
	// with their e-ID), so an operator can name themselves an organisation's
	// first admin before the site opens. Called only once the approval has
	// been accepted as this operator's; nil where the gateway cannot.
	Provision func(context.Context) (string, error) `json:"-"`
	// Name and RegNumber are the approving person's, from the CA, for a
	// screen that names them (people.handleEID). Never sent by this type.
	Name      string `json:"-"`
	RegNumber string `json:"-"`
}

// EIDReturn is how a start asks for a same-device return. SameDevice is a
// console open on a phone; Browser is the e-ID app's hint back to the browser
// it came from ("retScheme=…" or "retPkg=…", browserReturnHint), or empty.
// The gateway decides whether a callback is sent at all (v3 links only) and
// where to (the deployment's registered return page).
type EIDReturn struct {
	SameDevice bool
	Browser    string
}

// ErrInvalidReturn is a userChallengeVerifier outside the CA's bounds.
var ErrInvalidReturn = errors.New("invalid user_challenge_verifier")

// BrowserReturnHint is what components/EIDLogin.tsx's browserHint writes,
// without its "?": one key and a package name or URL scheme. A gateway drops
// anything else rather than send it to the CA.
var BrowserReturnHint = regexp.MustCompile(`^(retScheme|retPkg)=[A-Za-z0-9._-]{1,64}$`)

// EIDGateway is what the console asks of e-ID.
type EIDGateway interface {
	StartQR(ctx context.Context, back EIDReturn) (*EIDStart, error)
	// Poll asks what became of a session. verifier is the
	// userChallengeVerifier a same-device return carried, or empty; a
	// malformed one is ErrInvalidReturn, one that does not match the approval
	// sets ReturnMismatch.
	Poll(ctx context.Context, sessionID, verifier string) (*EIDResult, error)
	// QRLink is a v3 session's QR code for this second; ErrNoQRCode when the
	// session has none to redraw (legacy links).
	QRLink(ctx context.Context, sessionID string) (string, error)
	// Ready reports whether a relying party is configured now; the console
	// may set one after boot.
	Ready() bool
}

// ErrNoQRCode is a session whose QR code is not redrawn.
var ErrNoQRCode = errors.New("this e-ID session has no QR code to refresh")

var ErrEIDTaken = errors.New("that e-ID is already linked to another operator")

// UseEID gives the console its e-ID gateway. Without one the three routes
// answer 404: a deployment that never configured e-ID has no QR door.
func (c *Console) UseEID(gw EIDGateway) {
	c.eid = gw
	if c.flows == nil && c.db != nil {
		c.flows = eidflow.NewStore(c.db)
	}
}

// eidFlowPath covers both finishes: /session/eid and /me/eid.
const eidFlowPath = "/api/platform/v1"

func (c *Console) eidReady(w http.ResponseWriter) bool {
	if c.eid == nil || !c.eid.Ready() {
		httpx.Error(w, http.StatusNotFound, "e-ID sign-in is not configured on this console")
		return false
	}
	return true
}

func (c *Console) eidSession(w http.ResponseWriter, r *http.Request) (*EIDResult, bool) {
	r.Body = http.MaxBytesReader(w, r.Body, maxLoginBody)
	var req struct {
		SessionID string `json:"session_id"`
		FlowToken string `json:"flow_token"`
		// From /cp/eid/callback after a same-device approval.
		UserChallengeVerifier string `json:"user_challenge_verifier"`
	}
	if !Decode(w, r, &req) || strings.TrimSpace(req.SessionID) == "" {
		httpx.Error(w, http.StatusBadRequest, "session_id is required")
		return nil, false
	}
	// Asked before the CA is, as the workspace's holdsEIDFlow is: the session
	// id is in the QR code, and a poll without the starting browser's flow
	// learns nothing about the session — not even that it is still RUNNING.
	// Nothing is spent here; the finish below spends it once.
	if !c.flowHeld(w, r, req.SessionID, req.FlowToken, "could not sign you in") {
		return nil, false
	}
	result, err := c.eid.Poll(r.Context(), req.SessionID, strings.TrimSpace(req.UserChallengeVerifier))
	if errors.Is(err, ErrInvalidReturn) {
		httpx.Error(w, http.StatusBadRequest, ErrInvalidReturn.Error())
		return nil, false
	}
	if err != nil {
		httpx.Error(w, http.StatusBadGateway, config.EID().Name+" session check failed")
		return nil, false
	}
	// Still on the phone: handed back as it came, so the screen keeps polling.
	// Nothing was written, which RequireAudit (on /me/eid) has to be told.
	if result.State != "COMPLETE" {
		Unchanged(r.Context())
		httpx.JSON(w, http.StatusOK, result)
		return nil, false
	}
	if !result.Verified || result.Subject == "" {
		httpx.Error(w, http.StatusUnauthorized, "e-ID identity verification failed")
		return nil, false
	}
	// A return that carries a verifier must carry this approval's — the
	// workspace's returnMatches. Refused before the flow is spent, so the
	// tab that started the session can still finish a genuine approval.
	if result.ReturnMismatch {
		slog.Warn("control plane: e-ID return carried a userChallengeVerifier that does not match the approval")
		httpx.Error(w, http.StatusForbidden, "this e-ID approval does not match the request it returned with")
		return nil, false
	}
	// The QR code on the console's screen carries the session id, so anybody
	// who could see that screen — over a shoulder, in a screen share — could
	// otherwise finish an operator's approval as their own session. Only the
	// browser that started the session may finish it, and only once.
	outcome, err := c.flows.Consume(Scoped(r.Context()), req.SessionID, eidflow.Token(r, req.FlowToken))
	if err != nil {
		slog.Error("control plane: could not finish an e-ID flow", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign you in")
		return nil, false
	}
	if outcome != eidflow.Consumed {
		status, message := eidflow.Refusal(outcome)
		httpx.Error(w, status, message)
		return nil, false
	}
	eidflow.ClearCookie(w, eidFlowPath)
	return result, true
}

// ProveEID finishes a QR session this browser started on the console's door
// (HandleEIDStart) and answers the approval, without signing anybody in: for a
// screen where somebody else proves who they are (people.handleEID). A false
// answer has already been written.
func (c *Console) ProveEID(w http.ResponseWriter, r *http.Request) (*EIDResult, bool) {
	if !c.eidReady(w) {
		return nil, false
	}
	return c.eidSession(w, r)
}

// HandleEIDAvailable tells the sign-in screen whether to draw the QR door at
// all: a button that answers 404 when pressed is a broken promise.
func (c *Console) HandleEIDAvailable(w http.ResponseWriter, _ *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]bool{"enabled": c.EIDReady(), "mock": c.eidMock()})
}

// eidMock: the mock e-ID rail outside production, where the sign-in card may
// offer a one-click dev sign-in (the same rule as the users' mock_login,
// workspace/identity/sso.go). The rail approves any QR; which operator that
// is stays the e-ID link's — an operator who never linked e-ID is refused.
func (c *Console) eidMock() bool {
	m, ok := c.eid.(interface{ Mock() bool })
	return ok && c.EIDReady() && m.Mock() && !config.IsProduction()
}

// provisionPerson makes the operator who just proved their e-ID a platform
// person. Best effort: the link or sign-in has already succeeded, and the next
// one tries again.
func provisionPerson(ctx context.Context, result *EIDResult) {
	if result == nil || result.Provision == nil {
		return
	}
	if _, err := result.Provision(context.WithoutCancel(ctx)); err != nil {
		slog.Warn("control plane: could not make the operator's e-ID a platform person", "error", err)
	}
}

// EIDReady reports whether e-ID is connected: a relying party this deployment
// may use. Sign-in, signing and the console share it.
func (c *Console) EIDReady() bool { return c.eid != nil && c.eid.Ready() }

// HandleUnlinkEID takes the QR door off the signed-in account. Reasoned and
// audited like every other change to who may reach the console.
func (c *Console) HandleUnlinkEID(w http.ResponseWriter, r *http.Request) {
	sess, ok := SessionFrom(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var body Reasoned
	if !Decode(w, r, &body) {
		return
	}
	err := c.Do(r.Context(), sess, Change{
		Action:     "operator.eid.unlink",
		TargetType: "operator",
		TargetID:   sess.ID,
		Reason:     strings.TrimSpace(body.Reason),
	}, func(ctx context.Context, tx pgx.Tx) error {
		_, err := tx.Exec(ctx,
			`UPDATE operator.operator_accounts SET eid_person_etsi = NULL, updated_at = NOW() WHERE id = $1`, sess.ID)
		return err
	})
	if err != nil {
		Fail(w, err, "could not unlink the e-ID")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"status": "unlinked", "eid_linked": false})
}

// HandleEIDStart opens a QR session. Public, like /session: starting one proves
// nothing, and it sits in the same rate-limited group.
func (c *Console) HandleEIDStart(w http.ResponseWriter, r *http.Request) {
	if !c.eidReady(w) {
		return
	}
	// An absent body is a desktop's QR code, as it always was; a console on
	// a phone asks for a same-device return. Read leniently: the start never
	// read a body, and one it cannot use is a desktop's start, not a 400 —
	// under legacy links the gateway ignores the return altogether.
	// The e-ID login widget (public/eid-login.js) says the same with a
	// callbackUrl, sent only from a phone; the console's return page is fixed,
	// so only its presence is read.
	var req struct {
		SameDevice  bool   `json:"same_device"`
		Browser     string `json:"browser"`
		CallbackURL string `json:"callbackUrl"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxLoginBody)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		req.SameDevice, req.Browser = false, ""
	}
	req.SameDevice = req.SameDevice || req.CallbackURL != ""
	started, err := c.eid.StartQR(r.Context(), EIDReturn{SameDevice: req.SameDevice, Browser: req.Browser})
	if err != nil {
		slog.Warn("control plane: could not start an e-ID session", "error", err)
		httpx.Error(w, http.StatusBadGateway, config.EID().Name+" is not answering")
		return
	}
	if c.flows == nil {
		slog.ErrorContext(r.Context(), "control plane: no e-ID flow store is configured")
		httpx.Error(w, http.StatusInternalServerError, "the e-ID session could not be started")
		return
	}
	token, err := c.flows.Open(Scoped(r.Context()), started.SessionID)
	if err != nil {
		slog.Error("control plane: could not bind an e-ID session to this browser", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "the e-ID session could not be started")
		return
	}
	eidflow.SetCookie(w, eidFlowPath, token)
	httpx.JSON(w, http.StatusOK, struct {
		*EIDStart
		FlowToken string `json:"flow_token"`
	}{started, token})
}

// HandleEIDMockApprove approves a mock e-ID session, as the operator's phone
// would — the console door's «Dev нэвтрэх» on the mock rail, which waits for
// it. 404 off the mock rail and in production. Which operator that is stays
// the e-ID link's, as HandleEIDSignIn decides.
func (c *Console) HandleEIDMockApprove(w http.ResponseWriter, r *http.Request) {
	m, ok := c.eid.(interface{ ApproveMock(string) bool })
	if !ok || !c.eidMock() {
		httpx.Error(w, http.StatusNotFound, "no mock e-ID session to approve")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxLoginBody)
	var req struct {
		SessionID string `json:"session_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.SessionID) == "" {
		httpx.Error(w, http.StatusBadRequest, "session_id is required")
		return
	}
	if !m.ApproveMock(req.SessionID) {
		httpx.Error(w, http.StatusNotFound, "no mock e-ID session to approve")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// HandleEIDQR redraws a v3 QR code for the browser that started the session,
// once a second while it waits — the workspace's /auth/eid/qr, for the
// console's door. Nothing is spent and nothing but the link is returned.
func (c *Console) HandleEIDQR(w http.ResponseWriter, r *http.Request) {
	if !c.eidReady(w) {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxLoginBody)
	var req struct {
		SessionID string `json:"session_id"`
		FlowToken string `json:"flow_token"`
	}
	if !Decode(w, r, &req) || strings.TrimSpace(req.SessionID) == "" {
		httpx.Error(w, http.StatusBadRequest, "session_id is required")
		return
	}
	if !c.flowHeld(w, r, req.SessionID, req.FlowToken, "the e-ID QR code could not be drawn") {
		return
	}
	link, err := c.eid.QRLink(r.Context(), req.SessionID)
	if errors.Is(err, ErrNoQRCode) {
		httpx.Error(w, http.StatusNotFound, ErrNoQRCode.Error())
		return
	}
	if err != nil {
		slog.Error("control plane: could not draw an e-ID QR code", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "the e-ID QR code could not be drawn")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	httpx.JSON(w, http.StatusOK, map[string]string{"device_link_url": link})
}

// HandleEIDSignIn finishes a QR session as a sign-in.
//
// The session is NOT stepped up. The approval on the phone is one ceremony
// performed somewhere other than this browser, and a QR code can be relayed:
// an operator tricked into scanning somebody else's code hands over a session.
// It is recorded as such; nothing in the console currently asks for a fresh
// step-up before an action.
func (c *Console) HandleEIDSignIn(w http.ResponseWriter, r *http.Request) {
	if !c.eidReady(w) {
		return
	}
	result, ok := c.eidSession(w, r)
	if !ok {
		return
	}
	ctx := Scoped(r.Context())
	acct, found, err := c.lookupAccountWhere(ctx, `eid_person_etsi = $1`, result.Subject)
	if err != nil {
		slog.Error("control plane: could not read the operator account", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign you in")
		return
	}
	switch {
	case !found:
		c.denyLogin(ctx, w, "eid_unknown", acct, false)
		return
	case acct.disabled:
		c.denyLogin(ctx, w, "disabled", acct, true)
		return
	case acct.locked:
		c.denyLogin(ctx, w, "locked", acct, true)
		return
	case !acct.totpConfirmed:
		// A half-finished enrolment: the password door refuses it, and a
		// session from this one would sit in front of a step-up it can
		// never pass.
		c.denyLogin(ctx, w, "no_second_factor", acct, true)
		return
	}

	sess, token, expiresAt, err := c.beginSession(ctx, r, acct, "eid", false, nil)
	if err != nil {
		slog.Error("control plane: could not complete the sign-in", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign you in")
		return
	}
	telemetry.RecordControlPlaneLogin("success")
	provisionPerson(r.Context(), result)
	SetSessionCookie(w, token, expiresAt)
	httpx.JSON(w, http.StatusOK, map[string]any{
		"state":      "COMPLETE",
		"operator":   sess.Operator,
		"expires_at": expiresAt,
	})
}

// HandleLinkEID finishes a QR session against the signed-in operator. The
// answer is written to whoever is asking — the session, never the body.
func (c *Console) HandleLinkEID(w http.ResponseWriter, r *http.Request) {
	if !c.eidReady(w) {
		return
	}
	sess, ok := SessionFrom(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	result, ok := c.eidSession(w, r)
	if !ok {
		return
	}
	err := c.Record(r.Context(), sess, Change{
		Action:     "operator.eid.link",
		TargetType: "operator",
		TargetID:   sess.ID,
		After:      map[string]any{"subject": result.Subject},
	}, func(ctx context.Context, tx pgx.Tx) error {
		_, err := tx.Exec(ctx,
			`UPDATE operator.operator_accounts SET eid_person_etsi = $2, updated_at = NOW() WHERE id = $1`,
			sess.ID, result.Subject)
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return ErrEIDTaken
		}
		return err
	})
	switch {
	case errors.Is(err, ErrEIDTaken):
		// 409, not 403: nothing is forbidden, the identity is spoken for.
		httpx.Error(w, http.StatusConflict, err.Error())
		return
	case err != nil:
		slog.Error("control plane: could not link the e-ID", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not link the e-ID")
		return
	}
	provisionPerson(r.Context(), result)
	httpx.JSON(w, http.StatusOK, map[string]any{"state": "COMPLETE", "eid_linked": true})
}

// flowHeld is whether the browser's flow token still holds sessionID's flow,
// asked without spending it. It answers the refusal itself; failure is what a
// store that is missing or cannot be read is reported as.
func (c *Console) flowHeld(w http.ResponseWriter, r *http.Request, sessionID, echoed, failure string) bool {
	if c.flows == nil {
		slog.ErrorContext(r.Context(), "control plane: no e-ID flow store is configured")
		httpx.Error(w, http.StatusInternalServerError, failure)
		return false
	}
	outcome, err := c.flows.Check(Scoped(r.Context()), sessionID, eidflow.Token(r, echoed))
	if err != nil {
		slog.Error("control plane: could not check an e-ID flow", "error", err)
		httpx.Error(w, http.StatusInternalServerError, failure)
		return false
	}
	if outcome != eidflow.Held {
		status, message := eidflow.Refusal(outcome)
		httpx.Error(w, status, message)
		return false
	}
	return true
}
