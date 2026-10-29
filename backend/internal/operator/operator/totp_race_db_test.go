package operator

import (
	"context"
	"net/http"
	"sync"
	"testing"
	"time"
)

// One authenticator code opens one session, however many requests carry it at
// once. The replay tests beside this one send the code twice in a row; the
// second request then reads the first one's high-water mark and is refused
// before it writes anything. Sent together, both read the old mark, so only the
// conditional UPDATE in spendTOTPStep stands between them and two sessions.
func TestConcurrentSignInsWithOneCodeOpenOneSession(t *testing.T) {
	pool := openPool(t)
	service := New(pool)
	operator, secret := newOperator(t, pool, RoleOperator)
	code := codeAt(t, secret, time.Now())

	statuses := raceRequests(8, func() int {
		return signIn(t, service, operator.Email, "correct horse battery", code).Code
	})
	if statuses[http.StatusOK] != 1 {
		t.Fatalf("one code answered %v; want exactly one 200", statuses)
	}
	if got := auditCount(t, pool, operator.ID, "operator.session.begin"); got != 1 {
		t.Fatalf("one code opened %d sessions", got)
	}
}

func TestConcurrentStepUpsWithOneCodeConfirmOnce(t *testing.T) {
	pool := openPool(t)
	service := New(pool)
	operator, secret := newOperator(t, pool, RoleSuperadmin)

	signInRecorder := signIn(t, service, operator.Email, "correct horse battery", codeAt(t, secret, time.Now()))
	if signInRecorder.Code != http.StatusOK {
		t.Fatalf("sign-in answered %d: %s", signInRecorder.Code, signInRecorder.Body.String())
	}
	session, err := service.sessions.Resolve(context.Background(), sessionCookie(t, signInRecorder))
	if err != nil {
		t.Fatalf("resolve: %v", err)
	}

	code := codeAt(t, secret, time.Now().Add(TOTPPeriod*time.Second))
	statuses := raceRequests(8, func() int {
		return stepUp(t, service, session, code).Code
	})
	if statuses[http.StatusOK] != 1 {
		t.Fatalf("one step-up code answered %v; want exactly one 200", statuses)
	}
	if got := auditCount(t, pool, operator.ID, "operator.step_up"); got != 1 {
		t.Fatalf("one code recorded %d step-ups", got)
	}
}

// raceRequests releases n calls at once and counts the statuses they answer.
func raceRequests(n int, call func() int) map[int]int {
	var (
		start sync.WaitGroup
		done  sync.WaitGroup
		mu    sync.Mutex
	)
	statuses := map[int]int{}
	start.Add(1)
	for range n {
		done.Add(1)
		go func() {
			defer done.Done()
			start.Wait()
			status := call()
			mu.Lock()
			statuses[status]++
			mu.Unlock()
		}()
	}
	start.Done()
	done.Wait()
	return statuses
}
