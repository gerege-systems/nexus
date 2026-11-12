/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/credentials"
	"github.com/gerege-systems/nexus/backend/internal/platform/llm/gemini"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// unbounded is how long the models below hold a call nobody cancelled. A
// handler that takes anywhere near this long was not bounded at all.
const unbounded = 10 * time.Second

// slowModel is a provider that does not answer: it holds the call until the
// caller's context ends, as the HTTP clients do, and fails in a provider's
// words.
type slowModel struct{ calls atomic.Int32 }

func (m *slowModel) GenerateContent(ctx context.Context, _ gemini.Request) (gemini.Response, error) {
	m.calls.Add(1)
	select {
	case <-ctx.Done():
		return gemini.Response{}, fmt.Errorf(`openai: http: Post "https://provider.example/v1/chat/completions": %w`, ctx.Err())
	case <-time.After(unbounded):
		return gemini.Response{}, errors.New("openai: nothing ended the call")
	}
}

// ploddingModel answers each call in time and always asks for another lookup,
// so no single call is slow and the request as a whole never ends by itself.
type ploddingModel struct {
	each  time.Duration
	calls atomic.Int32
}

func (m *ploddingModel) GenerateContent(ctx context.Context, _ gemini.Request) (gemini.Response, error) {
	m.calls.Add(1)
	select {
	case <-ctx.Done():
		return gemini.Response{}, fmt.Errorf(`openai: http: Post "https://provider.example/v1/chat/completions": %w`, ctx.Err())
	case <-time.After(m.each):
	}
	call := gemini.Part{FunctionCall: &gemini.FunctionCall{Name: platformDocs, Args: map[string]any{"query": "e-ID"}}}
	return gemini.Response{Candidates: []gemini.Candidate{{Content: gemini.Content{Role: "model", Parts: []gemini.Part{call}}}}}, nil
}

// boundedService is the assistant answered by model, chat and speech alike,
// with budget in place of RequestTimeout.
func boundedService(model generator, budget time.Duration) *Service {
	copilot := NewCopilotService(nil)
	copilot.chat = model
	copilot.chatFor = [3]string{settings.Get(settings.AIProvider), settings.Get(settings.AIModel), credentials.AIKey()}
	copilot.tts, copilot.ttsModel, copilot.ttsKey = model, settings.Get(settings.AITTSModel), apiKey()
	return &Service{copilot: copilot, budget: budget}
}

// captureLog collects what the handlers log for the length of a test.
func captureLog(t *testing.T) *bytes.Buffer {
	t.Helper()
	var log bytes.Buffer
	previous := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(&log, nil)))
	t.Cleanup(func() { slog.SetDefault(previous) })
	return &log
}

func ask(handler http.HandlerFunc, body string) (*httptest.ResponseRecorder, time.Duration) {
	r := httptest.NewRequest(http.MethodPost, "/api/v1/ai", strings.NewReader(body))
	r = r.WithContext(nexus.WithWorkspaceID(r.Context(), "tenant-1"))
	w := httptest.NewRecorder()
	start := time.Now()
	handler(w, r)
	return w, time.Since(start)
}

// timedOut checks the answer a request gets when its budget ran out: the
// assistant's own 502, by code, with none of the provider's or Go's words.
func timedOut(t *testing.T, w *httptest.ResponseRecorder, took time.Duration, log *bytes.Buffer) {
	t.Helper()
	if took >= unbounded/2 {
		t.Fatalf("the handler took %s: nothing bounded the request", took)
	}
	if w.Code != http.StatusBadGateway {
		t.Fatalf("answered %d %s; want 502", w.Code, w.Body)
	}
	var body struct{ Error, Code string }
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatalf("the answer is not JSON: %s", w.Body)
	}
	if body.Code != "ai_unavailable" || body.Error == "" {
		t.Errorf("answered %s; want the code ai_unavailable and a sentence for the person", w.Body)
	}
	for _, internal := range []string{"deadline", "context", "provider.example", "openai"} {
		if strings.Contains(strings.ToLower(w.Body.String()), internal) {
			t.Errorf("the answer quotes the failure (%q): %s", internal, w.Body)
		}
	}
	if n := strings.Count(log.String(), "ran out of time"); n != 1 {
		t.Errorf("the timeout was logged %d times; want once:\n%s", n, log)
	}
}

// Every route that asks a model answers inside its budget when the model does
// not: a 502 the client can word, the cause logged once, and the provider not
// asked again.
//
// Without the bound the handler waited out the provider — three attempts of a
// minute each — while the server's write deadline closed the connection under
// it, so the browser got a 502 from nginx and the tokens were spent anyway.
func TestASlowModelIsAnsweredWithATimeoutNotWaitedFor(t *testing.T) {
	// local, so /translate reaches a model at all: under the other policies it
	// is refused before one is asked.
	t.Setenv("AI_DATA_POLICY", "local")

	for _, tc := range []struct {
		route   string
		handler func(*Service) http.HandlerFunc
		body    string
	}{
		{"copilot", func(s *Service) http.HandlerFunc { return s.HandleAICopilot }, `{"prompt":"сайн уу"}`},
		{"chat", func(s *Service) http.HandlerFunc { return s.HandleAIChat }, `{"prompt":"сайн уу"}`},
		{"stt", func(s *Service) http.HandlerFunc { return s.HandleAISTT }, `{"audio":{"mime":"audio/wav","data":"AAAA"}}`},
		{"tts", func(s *Service) http.HandlerFunc { return s.HandleAITTS }, `{"text":"сайн уу"}`},
		{"translate", func(s *Service) http.HandlerFunc { return s.HandleAITranslate }, `{"text":"сайн уу","target_lang":"en"}`},
	} {
		t.Run(tc.route, func(t *testing.T) {
			log := captureLog(t)
			model := &slowModel{}
			s := boundedService(model, 100*time.Millisecond)

			w, took := ask(tc.handler(s), tc.body)

			timedOut(t, w, took, log)
			if n := model.calls.Load(); n != 1 {
				t.Errorf("the model was asked %d times; want once, and nothing after the budget ended", n)
			}
		})
	}
}

// The budget is the request's, not a call's. A model that answers every call in
// time and keeps asking for lookups would otherwise run all its rounds — each
// inside its own limit, the sum far outside the write deadline.
func TestTheBudgetCoversEveryRoundOfARequest(t *testing.T) {
	t.Setenv("AI_DATA_POLICY", "local") // the model reads what a lookup finds, so the rounds go on
	log := captureLog(t)
	model := &ploddingModel{each: 150 * time.Millisecond}
	s := boundedService(model, 250*time.Millisecond)

	w, took := ask(s.HandleAIChat, `{"prompt":"e-ID гэж юу вэ?"}`)

	timedOut(t, w, took, log)
	if n := model.calls.Load(); n >= maxToolRounds {
		t.Errorf("the model was asked %d times: each round had the budget to itself", n)
	}
}

// Left alone, a handler bounds itself with RequestTimeout: a Service built
// without a budget is not a Service without a deadline.
func TestARequestIsBoundedByRequestTimeoutUnlessATestSaysOtherwise(t *testing.T) {
	ctx, cancel := (&Service{}).bounded(httptest.NewRequest(http.MethodPost, "/api/v1/ai/chat", nil))
	defer cancel()
	deadline, ok := ctx.Deadline()
	if !ok {
		t.Fatal("the request has no deadline")
	}
	if left := time.Until(deadline); left > RequestTimeout || left < RequestTimeout-5*time.Second {
		t.Errorf("the request has %s left; want RequestTimeout (%s)", left, RequestTimeout)
	}
}
