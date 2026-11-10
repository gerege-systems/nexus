package operator

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	eidflow "github.com/gerege-systems/nexus/backend/internal/platform/eid/flow"
)

// fakeEID answers every poll the same way: the phone has approved, and this is
// who it was. What the console does with that is what the test is about.
type fakeEID struct{ subject string }

// Each start is a new session, as a CA's are: a flow is bound once per id.
func (f fakeEID) StartQR(context.Context, EIDReturn) (*EIDStart, error) {
	return &EIDStart{SessionID: fmt.Sprintf("fake-%d", time.Now().UnixNano()), VerificationCode: "1234"}, nil
}

func (f fakeEID) QRLink(context.Context, string) (string, error) { return "", ErrNoQRCode }

func (f fakeEID) Poll(context.Context, string, string) (*EIDResult, error) {
	return &EIDResult{State: "COMPLETE", Subject: f.subject, Verified: true}, nil
}

// An e-ID the console has never seen opens nothing. Once an operator links it,
// it opens their account and nobody else may link the same one.
func TestEIDOpensOnlyALinkedAccount(t *testing.T) {
	pool := openPool(t)
	service := New(pool)
	subject := "PNOMN-TEST" + time.Now().Format("150405.000")
	service.UseEID(fakeEID{subject: subject})
	operator, _ := newOperator(t, pool, RoleOperator)

	if rec := eidSignIn(t, service); rec.Code != http.StatusUnauthorized {
		t.Fatalf("an unlinked e-ID signed in: %d %s", rec.Code, rec.Body.String())
	}

	session := Session{Operator: operator}
	if rec := eidLink(t, service, session); rec.Code != http.StatusOK {
		t.Fatalf("linking answered %d: %s", rec.Code, rec.Body.String())
	}
	if got := auditCount(t, pool, operator.ID, "operator.eid.link"); got != 1 {
		t.Fatalf("linking wrote %d audit rows, want 1", got)
	}

	rec := eidSignIn(t, service)
	if rec.Code != http.StatusOK {
		t.Fatalf("e-ID sign-in answered %d: %s", rec.Code, rec.Body.String())
	}
	resolved, err := service.sessions.Resolve(context.Background(), sessionCookie(t, rec))
	if err != nil {
		t.Fatalf("the issued token does not resolve: %v", err)
	}
	// Not stepped up: a relayed QR code must not hand over a session that may
	// already do destructive things. The authenticator code is still asked.
	if resolved.ID != operator.ID || !resolved.EIDLinked || resolved.SteppedUp(time.Now()) {
		t.Fatalf("the session is not the linked operator's, or starts stepped up: %+v", resolved)
	}
	if got := auditCount(t, pool, operator.ID, "operator.session.begin"); got != 1 {
		t.Fatalf("sign-in wrote %d audit rows, want 1", got)
	}

	other, _ := newOperator(t, pool, RoleSupport)
	if rec := eidLink(t, service, Session{Operator: other}); rec.Code != http.StatusConflict {
		t.Fatalf("a second operator took the same e-ID: %d %s", rec.Code, rec.Body.String())
	}

	body := strings.NewReader(`{"reason":"lost the phone"}`)
	request := httptest.NewRequest(http.MethodDelete, "/api/platform/v1/me/eid", body)
	request = request.WithContext(WithSession(request.Context(), session))
	recorder := httptest.NewRecorder()
	service.HandleUnlinkEID(recorder, request)
	if recorder.Code != http.StatusOK {
		t.Fatalf("unlinking answered %d: %s", recorder.Code, recorder.Body.String())
	}
	if rec := eidSignIn(t, service); rec.Code != http.StatusUnauthorized {
		t.Fatalf("an unlinked e-ID still signed in: %d", rec.Code)
	}
}

// eidStart starts a QR session the way the browser does and returns the id and
// the cookie that binds it.
func eidStart(t *testing.T, service *Console) (string, *http.Cookie) {
	t.Helper()
	recorder := httptest.NewRecorder()
	service.HandleEIDStart(recorder, httptest.NewRequest(http.MethodPost, "/api/platform/v1/session/eid/start", nil))
	if recorder.Code != http.StatusOK {
		t.Fatalf("starting answered %d: %s", recorder.Code, recorder.Body.String())
	}
	var started struct {
		SessionID string `json:"session_id"`
		FlowToken string `json:"flow_token"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &started); err != nil || started.FlowToken == "" {
		t.Fatalf("the start response carries no flow token: %s", recorder.Body.String())
	}
	for _, cookie := range recorder.Result().Cookies() {
		if cookie.Name == eidflow.CookieName && cookie.Value == started.FlowToken {
			return started.SessionID, cookie
		}
	}
	t.Fatalf("starting set no flow cookie: %+v", recorder.Result().Cookies())
	return "", nil
}

func eidSignIn(t *testing.T, service *Console) *httptest.ResponseRecorder {
	t.Helper()
	sessionID, cookie := eidStart(t, service)
	body, _ := json.Marshal(map[string]string{"session_id": sessionID})
	request := httptest.NewRequest(http.MethodPost, "/api/platform/v1/session/eid", strings.NewReader(string(body)))
	request.AddCookie(cookie)
	recorder := httptest.NewRecorder()
	service.HandleEIDSignIn(recorder, request)
	// The same approval never opens a second session.
	if recorder.Code == http.StatusOK {
		replay := httptest.NewRequest(http.MethodPost, "/api/platform/v1/session/eid", strings.NewReader(string(body)))
		replay.AddCookie(cookie)
		again := httptest.NewRecorder()
		service.HandleEIDSignIn(again, replay)
		if again.Code != http.StatusForbidden {
			t.Fatalf("a replayed e-ID finish answered %d: %s", again.Code, again.Body.String())
		}
	}
	return recorder
}

func eidLink(t *testing.T, service *Console, session Session) *httptest.ResponseRecorder {
	t.Helper()
	sessionID, cookie := eidStart(t, service)
	body, _ := json.Marshal(map[string]string{"session_id": sessionID})
	request := httptest.NewRequest(http.MethodPost, "/api/platform/v1/me/eid", strings.NewReader(string(body)))
	request.AddCookie(cookie)
	request = request.WithContext(WithSession(request.Context(), session))
	recorder := httptest.NewRecorder()
	service.HandleLinkEID(recorder, request)
	return recorder
}

func (fakeEID) Ready() bool { return true }

// runningEID answers every poll as a phone that has not been looked at yet.
type runningEID struct{ fakeEID }

func (runningEID) Poll(context.Context, string, string) (*EIDResult, error) {
	return &EIDResult{State: "RUNNING"}, nil
}

// A link that is still waiting on the phone wrote nothing, so the poll's
// RUNNING reaches the screen through RequireAudit instead of being turned into
// "this action was not recorded".
func TestALinkStillWaitingOnThePhoneIsNotWithheld(t *testing.T) {
	pool := openPool(t)
	service := New(pool)
	service.UseEID(runningEID{})
	operator, _ := newOperator(t, pool, RoleOperator)

	sessionID, cookie := eidStart(t, service)
	request := httptest.NewRequest(http.MethodPost, "/api/platform/v1/me/eid",
		strings.NewReader(`{"session_id":"`+sessionID+`"}`))
	request.AddCookie(cookie)
	request = request.WithContext(WithSession(request.Context(), Session{Operator: operator}))
	recorder := httptest.NewRecorder()
	service.RequireAudit(http.HandlerFunc(service.HandleLinkEID)).ServeHTTP(recorder, request)
	if recorder.Code != http.StatusOK || !strings.Contains(recorder.Body.String(), "RUNNING") {
		t.Fatalf("a waiting link answered %d: %s", recorder.Code, recorder.Body.String())
	}
}

// An account whose authenticator was never confirmed is a half-finished
// enrolment: the password door refuses it, and the e-ID door must too.
func TestEIDDoesNotOpenAnUnenrolledAccount(t *testing.T) {
	pool := openPool(t)
	service := New(pool)
	subject := "PNOMN-UNENR" + time.Now().Format("150405.000")
	service.UseEID(fakeEID{subject: subject})
	operator, _ := newOperator(t, pool, RoleOperator)
	if _, err := pool.Exec(context.Background(),
		`UPDATE operator.operator_accounts SET eid_person_etsi = $2, totp_confirmed_at = NULL WHERE id = $1::uuid`,
		operator.ID, subject); err != nil {
		t.Fatal(err)
	}
	if rec := eidSignIn(t, service); rec.Code != http.StatusUnauthorized {
		t.Fatalf("an unenrolled account signed in with e-ID: %d %s", rec.Code, rec.Body.String())
	}
}

// provingEID approves as somebody who is not an operator, and can be filed.
type provingEID struct{ fakeEID }

func (p provingEID) Poll(ctx context.Context, id, v string) (*EIDResult, error) {
	result, _ := p.fakeEID.Poll(ctx, id, v)
	result.Name, result.RegNumber = "Бат Болд", "АА00112233"
	result.Provision = func(context.Context) (string, error) { return "user-1", nil }
	return result, nil
}

// ProveEID hands back the approval of the person in front of the screen —
// only to the browser that started the session, and only once — and opens no
// operator session.
func TestProveEIDAnswersTheApprovalOnceToTheBrowserThatStartedIt(t *testing.T) {
	pool := openPool(t)
	service := New(pool)
	service.UseEID(provingEID{fakeEID{subject: "PNOMN-PROVE" + time.Now().Format("150405.000")}})

	sessionID, cookie := eidStart(t, service)
	body, _ := json.Marshal(map[string]string{"session_id": sessionID})
	finish := func(withCookie bool) (*EIDResult, bool, *httptest.ResponseRecorder) {
		request := httptest.NewRequest(http.MethodPost, "/api/platform/v1/people/eid", strings.NewReader(string(body)))
		if withCookie {
			request.AddCookie(cookie)
		}
		recorder := httptest.NewRecorder()
		result, ok := service.ProveEID(recorder, request)
		return result, ok, recorder
	}

	if _, ok, rec := finish(false); ok || rec.Code == http.StatusOK {
		t.Fatalf("another browser finished the approval: %d %s", rec.Code, rec.Body.String())
	}
	result, ok, rec := finish(true)
	if !ok || result.Name != "Бат Болд" || result.RegNumber != "АА00112233" || result.Provision == nil {
		t.Fatalf("the starting browser did not get the approval: ok=%v %+v %s", ok, result, rec.Body.String())
	}
	for _, c := range rec.Result().Cookies() {
		if c.Name == SessionCookieName {
			t.Fatal("proving an e-ID opened an operator session")
		}
	}
	if _, ok, rec := finish(true); ok || rec.Code != http.StatusForbidden {
		t.Fatalf("a replayed approval answered %d: %s", rec.Code, rec.Body.String())
	}
}
