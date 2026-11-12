package operator

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	eidflow "github.com/gerege-systems/nexus/backend/internal/platform/eid/flow"
)

// scriptedEID answers every poll with the result it was given.
type scriptedEID struct {
	result EIDResult
	// asked records the return the last start asked for, when set.
	asked *EIDReturn
}

func (s scriptedEID) StartQR(_ context.Context, back EIDReturn) (*EIDStart, error) {
	if s.asked != nil {
		*s.asked = back
	}
	return &EIDStart{SessionID: "s1", VerificationCode: "1234"}, nil
}

func (s scriptedEID) QRLink(context.Context, string) (string, error) {
	return "https://ca.eidmongolia.mn/dl?deviceLinkType=QR&elapsedSeconds=1", nil
}

func (s scriptedEID) Poll(context.Context, string, string) (*EIDResult, error) {
	r := s.result
	return &r, nil
}

// spendOnce binds one token to s1 and spends it once.
type spendOnce struct{ spent bool }

func (f *spendOnce) Open(context.Context, string) (string, error) { return "tok", nil }

func (f *spendOnce) Consume(_ context.Context, sessionID, token string) (eidflow.Outcome, error) {
	if sessionID != "s1" || token != "tok" {
		return eidflow.Unbound, nil
	}
	if f.spent {
		return eidflow.Spent, nil
	}
	f.spent = true
	return eidflow.Consumed, nil
}

// Check is the pre-poll check a database store answers.
func (f *spendOnce) Check(_ context.Context, sessionID, token string) (eidflow.Outcome, error) {
	if sessionID != "s1" || token != "tok" {
		return eidflow.Unbound, nil
	}
	if f.spent {
		return eidflow.Spent, nil
	}
	return eidflow.Held, nil
}

func (f *spendOnce) Reopen(context.Context, string, string) error { return nil }

func consoleFinish(c *Console, body string, cookie *http.Cookie) *httptest.ResponseRecorder {
	r := httptest.NewRequest(http.MethodPost, "/api/platform/v1/session/eid", strings.NewReader(body))
	if cookie != nil {
		r.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	if _, ok := c.eidSession(w, r); ok {
		w.WriteHeader(http.StatusOK)
	}
	return w
}

// An approval the gateway could not verify opens nothing, and does not spend
// the flow of the browser that is still waiting on a real one.
func TestTheConsoleRefusesAnUnverifiedApproval(t *testing.T) {
	flows := &spendOnce{}
	c := &Console{eid: scriptedEID{result: EIDResult{State: "COMPLETE", Subject: "PNOMN-1", Verified: false}}, flows: flows}
	w := consoleFinish(c, `{"session_id":"s1","flow_token":"tok"}`, nil)
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("an unverified approval answered %d: %s", w.Code, w.Body.String())
	}
	if flows.spent {
		t.Fatal("a refused approval spent the flow")
	}
}

// The session id is on the console's screen, in the QR code. Knowing it opens
// nothing without the flow the starting browser holds, and the flow opens
// once.
func TestTheConsoleFinishesAQRSessionOnlyInTheBrowserThatStartedIt(t *testing.T) {
	flows := &spendOnce{}
	c := &Console{eid: scriptedEID{result: EIDResult{State: "COMPLETE", Subject: "PNOMN-1", Verified: true}}, flows: flows}

	if w := consoleFinish(c, `{"session_id":"s1"}`, nil); w.Code != http.StatusForbidden {
		t.Fatalf("a finish with no flow answered %d: %s", w.Code, w.Body.String())
	}
	cookie := &http.Cookie{Name: eidflow.CookieName, Value: "tok"}
	if w := consoleFinish(c, `{"session_id":"s1"}`, cookie); w.Code != http.StatusOK {
		t.Fatalf("the starting browser was refused: %d %s", w.Code, w.Body.String())
	}
	if w := consoleFinish(c, `{"session_id":"s1"}`, cookie); w.Code != http.StatusForbidden {
		t.Fatalf("a replayed finish answered %d: %s", w.Code, w.Body.String())
	}
}

// countingEID counts the polls that reached the CA.
type countingEID struct {
	scriptedEID
	polls *int
}

func (c countingEID) Poll(ctx context.Context, id, verifier string) (*EIDResult, error) {
	*c.polls++
	return c.scriptedEID.Poll(ctx, id, verifier)
}

// The session id is on the screen, so a poll without the starting browser's
// flow is refused before the CA is asked: it learns nothing about the session,
// not even that it is still RUNNING. The starting browser polls as long as it
// needs to, and the check spends nothing.
func TestTheConsoleChecksTheFlowBeforeAskingTheCA(t *testing.T) {
	polls := 0
	flows := &spendOnce{}
	c := &Console{eid: countingEID{scriptedEID{result: EIDResult{State: "RUNNING"}}, &polls}, flows: flows}

	if w := consoleFinish(c, `{"session_id":"s1"}`, nil); w.Code != http.StatusForbidden {
		t.Fatalf("a poll with no flow answered %d: %s", w.Code, w.Body.String())
	}
	if w := consoleFinish(c, `{"session_id":"s1","flow_token":"not-it"}`, nil); w.Code != http.StatusForbidden {
		t.Fatalf("a poll with another flow answered %d: %s", w.Code, w.Body.String())
	}
	if polls != 0 {
		t.Fatalf("a refused poll reached the CA %d times", polls)
	}
	cookie := &http.Cookie{Name: eidflow.CookieName, Value: "tok"}
	for i := 0; i < 2; i++ {
		w := consoleFinish(c, `{"session_id":"s1"}`, cookie)
		if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), "RUNNING") {
			t.Fatalf("the starting browser's poll %d answered %d: %s", i+1, w.Code, w.Body.String())
		}
	}
	if polls != 2 || flows.spent {
		t.Fatalf("polls %d, spent %v: a RUNNING poll must reach the CA and spend nothing", polls, flows.spent)
	}
}

// The console's v3 QR code is redrawn only for the browser that started it.
func TestTheConsoleRedrawsTheQRCodeOnlyForItsBrowser(t *testing.T) {
	c := &Console{eid: scriptedEID{}, flows: &spendOnce{}}
	ask := func(body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		c.HandleEIDQR(w, httptest.NewRequest(http.MethodPost, "/api/platform/v1/session/eid/qr", strings.NewReader(body)))
		return w
	}
	if w := ask(`{"session_id":"s1"}`); w.Code != http.StatusForbidden {
		t.Fatalf("no flow: %d %s", w.Code, w.Body.String())
	}
	if w := ask(`{"session_id":"s1","flow_token":"tok"}`); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), "elapsedSeconds=1") {
		t.Fatalf("the starting browser: %d %s", w.Code, w.Body.String())
	}
}

// A return whose verifier is not the approval's signs nobody in and leaves
// the starting browser's flow for the genuine approval.
func TestTheConsoleRefusesAReturnFromAnotherApproval(t *testing.T) {
	flows := &spendOnce{}
	c := &Console{eid: scriptedEID{result: EIDResult{State: "COMPLETE", Subject: "PNOMN-1", Verified: true, ReturnMismatch: true}}, flows: flows}
	w := consoleFinish(c, `{"session_id":"s1","flow_token":"tok","user_challenge_verifier":"c29tZWJvZHktZWxzZXMtdmVyaWZpZXItZm9yLWFub3RoZXI"}`, nil)
	if w.Code != http.StatusForbidden || flows.spent {
		t.Fatalf("a mismatched return answered %d (spent %v): %s", w.Code, flows.spent, w.Body.String())
	}
}

// invalidReturnEID refuses every verifier the way the gateway refuses one
// outside the CA's bounds.
type invalidReturnEID struct{ scriptedEID }

func (invalidReturnEID) Poll(context.Context, string, string) (*EIDResult, error) {
	return nil, ErrInvalidReturn
}

func TestTheConsoleAnswersAMalformedReturnWith400(t *testing.T) {
	flows := &spendOnce{}
	c := &Console{eid: invalidReturnEID{}, flows: flows}
	w := consoleFinish(c, `{"session_id":"s1","flow_token":"tok","user_challenge_verifier":"not a verifier!"}`, nil)
	if w.Code != http.StatusBadRequest || flows.spent {
		t.Fatalf("a malformed verifier answered %d (spent %v): %s", w.Code, flows.spent, w.Body.String())
	}
}

// A desktop starts as it always did, with no body; a phone asks for a
// same-device return with the browser hint the e-ID app returns to (the
// gateway drops a hint that is not one).
func TestTheConsoleStartPassesThePhonesReturn(t *testing.T) {
	var asked EIDReturn
	c := &Console{eid: scriptedEID{asked: &asked}, flows: &spendOnce{}}
	start := func(body string) *httptest.ResponseRecorder {
		asked = EIDReturn{Browser: "unset"}
		w := httptest.NewRecorder()
		c.HandleEIDStart(w, httptest.NewRequest(http.MethodPost, "/api/platform/v1/session/eid/start", strings.NewReader(body)))
		return w
	}
	if w := start(""); w.Code != http.StatusOK || asked != (EIDReturn{}) {
		t.Fatalf("a desktop start: %d %+v %s", w.Code, asked, w.Body.String())
	}
	if w := start(`{"same_device":true,"browser":"retScheme=googlechromes"}`); w.Code != http.StatusOK || asked != (EIDReturn{SameDevice: true, Browser: "retScheme=googlechromes"}) {
		t.Fatalf("a phone start: %d %+v %s", w.Code, asked, w.Body.String())
	}
	// A body the start cannot use is a desktop's start, never a 400: the
	// start read no body before, and under legacy links nothing it says counts.
	for _, body := range []string{"not json", `{"same_device":"yes"}`} {
		if w := start(body); w.Code != http.StatusOK || asked != (EIDReturn{}) {
			t.Fatalf("body %q: %d %+v", body, w.Code, asked)
		}
	}
}

func (scriptedEID) Ready() bool { return true }

// mockEID is the mock rail: everything scriptedEID is, and Mock.
type mockEID struct{ scriptedEID }

func (mockEID) Mock() bool { return true }

func TestEIDAvailableOffersDevSignInOnlyOnTheMockRail(t *testing.T) {
	t.Setenv("ENVIRONMENT", "development")
	for _, tc := range []struct {
		name string
		eid  EIDGateway
		want string
	}{
		{"mock rail", mockEID{}, `{"enabled":true,"mock":true}`},
		{"real rail", scriptedEID{}, `{"enabled":true,"mock":false}`},
		{"no e-ID", nil, `{"enabled":false,"mock":false}`},
	} {
		w := httptest.NewRecorder()
		(&Console{eid: tc.eid}).HandleEIDAvailable(w, httptest.NewRequest(http.MethodGet, "/session/eid", nil))
		if got := strings.TrimSpace(w.Body.String()); got != tc.want {
			t.Errorf("%s: %s, want %s", tc.name, got, tc.want)
		}
	}
}
