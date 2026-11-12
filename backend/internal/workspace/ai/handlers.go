/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ai

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// RequestTimeout bounds one assistant request, whole: every round the model
// takes, every retry of a call, and every tool and connector it asks for.
//
// It has to end before the server's write deadline (internal/server
// writeTimeout, 40 s). An answer can be maxToolRounds model calls, each tried
// three times at a minute an attempt, with connectors in between: unbounded,
// that is minutes, and past the write deadline Go closes the connection with
// nothing written. The write deadline does not cancel the request's context
// either, so the handler went on asking the provider — and spending its tokens
// — for an answer nobody could receive. Thirty seconds leaves the handler room
// to say so instead. internal/server's timeouts test holds the two against
// each other.
//
// If answers ever need longer than this, the shape is a streamed response with
// its own write deadline, not a larger number here.
const RequestTimeout = 30 * time.Second

// Service provides the platform's AI capabilities.
type Service struct {
	db      nexus.DB
	copilot *CopilotService
	// budget is RequestTimeout when zero. A test sets it, because a test cannot
	// wait half a minute for a model that never answers.
	budget time.Duration
}

// NewService builds the AI service.
func NewService(db nexus.DB) *Service {
	return &Service{
		db:      db,
		copilot: NewCopilotService(db),
	}
}

// bounded is the request's context with the assistant's budget on it. A handler
// takes it before anything else, so reading the body spends the same budget.
func (s *Service) bounded(r *http.Request) (context.Context, context.CancelFunc) {
	budget := s.budget
	if budget <= 0 {
		budget = RequestTimeout
	}
	return context.WithTimeout(r.Context(), budget)
}

func (s *Service) HandleAICopilot(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := s.bounded(r)
	defer cancel()
	telemetry.RecordAIRequest("copilot")
	s.recordAIUse(r, "copilot")
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}

	var req struct {
		Prompt string `json:"prompt"`
	}
	if err := httpx.DecodeLimited(r, &req, 1<<16); err != nil || req.Prompt == "" {
		httpx.Error(w, http.StatusBadRequest, "invalid prompt")
		return
	}

	res, err := s.copilot.Query(ctx, CopilotRequest{
		Prompt:   req.Prompt,
		TenantID: tenantID,
	})
	if err != nil {
		fail(ctx, w, err, "answer a question")
		return
	}

	httpx.JSON(w, http.StatusOK, res)
}

func (s *Service) HandleAIChat(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := s.bounded(r)
	defer cancel()
	telemetry.RecordAIRequest("chat")
	s.recordAIUse(r, "chat")
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	var req CopilotRequest
	if err := httpx.DecodeLimited(r, &req, 1<<20); err != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid AI request")
		return
	}
	req.TenantID = tenantID
	// What a confirmation is bound to (confirm.go): this session, never the raw token.
	if token := auth.TokenFromRequest(r); token != "" {
		req.Session = auth.HashSessionToken(token)
	}
	res, err := s.copilot.Query(ctx, req)
	if err != nil {
		fail(ctx, w, err, "answer a question")
		return
	}
	httpx.JSON(w, http.StatusOK, res)
}

func (s *Service) HandleAISTT(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := s.bounded(r)
	defer cancel()
	telemetry.RecordAIRequest("stt")
	s.recordAIUse(r, "stt")
	var req struct {
		Audio Audio `json:"audio"`
	}
	if err := httpx.DecodeLimited(r, &req, 1<<20); err != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid audio request")
		return
	}
	text, err := s.copilot.Transcribe(ctx, req.Audio)
	if err != nil {
		fail(ctx, w, err, "transcribe audio")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"text": text})
}

func (s *Service) HandleAITTS(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := s.bounded(r)
	defer cancel()
	telemetry.RecordAIRequest("tts")
	s.recordAIUse(r, "tts")
	var req struct {
		Text string `json:"text"`
	}
	if err := httpx.DecodeLimited(r, &req, 16<<10); err != nil || req.Text == "" {
		httpx.Error(w, http.StatusBadRequest, "text is required")
		return
	}
	audio, err := s.copilot.Speak(ctx, req.Text)
	if err != nil {
		fail(ctx, w, err, "speak an answer")
		return
	}
	httpx.JSON(w, http.StatusOK, audio)
}

func (s *Service) HandleAITranslate(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := s.bounded(r)
	defer cancel()
	telemetry.RecordAIRequest("translate")
	s.recordAIUse(r, "translate")
	var req struct {
		Text   string `json:"text"`
		Audio  *Audio `json:"audio"`
		Target string `json:"target_lang"`
		Speak  bool   `json:"speak"`
	}
	if err := httpx.DecodeLimited(r, &req, 1<<20); err != nil || req.Target == "" {
		httpx.Error(w, http.StatusBadRequest, "invalid translation request")
		return
	}
	if req.Text == "" && req.Audio != nil {
		var err error
		req.Text, err = s.copilot.Transcribe(ctx, *req.Audio)
		if err != nil {
			fail(ctx, w, err, "transcribe audio")
			return
		}
	}
	if strings.TrimSpace(req.Text) == "" {
		httpx.Error(w, http.StatusBadRequest, "there is nothing to translate")
		return
	}
	translated, err := s.copilot.Translate(ctx, req.Text, req.Target)
	if err != nil {
		fail(ctx, w, err, "translate")
		return
	}
	result := map[string]any{"source_text": req.Text, "translated": translated}
	if req.Speak {
		if sound, e := s.copilot.Speak(ctx, translated); e == nil {
			result["audio"] = sound
		}
	}
	httpx.JSON(w, http.StatusOK, result)
}

// The assistant's shared prompts and its knowledge are administered in the
// console now — internal/console/assistant — because they are the
// deployment's rather than any one organisation's. What stays here is the
// reading side: the copilot still takes the shared row first and an
// organisation's own after it.

func (s *Service) HandleAIForecast(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}

	// The same gate as the copilot's: the app installed here, its permission held.
	for _, tool := range s.copilot.callerTools(r.Context(), tenantID) {
		if tool.Name != stockForecastTool || tool.Call == nil {
			continue
		}
		// Counted only when there is a forecast to make: the 404 below is not
		// an AI call and must not spend the organisation's allowance.
		telemetry.RecordAIRequest("forecast")
		s.recordAIUse(r, "forecast")
		forecast, err := tool.Call(r.Context(), tenantID, nil)
		if err != nil {
			httpx.ServerError(w, r, err, "failed to generate forecast")
			return
		}
		httpx.JSON(w, http.StatusOK, forecast)
		return
	}

	httpx.Error(w, http.StatusNotFound, "no app on this deployment produces a stock forecast")
}

const stockForecastTool = "stock_forecast"

func (s *Service) recordAIUse(r *http.Request, kind string) {
	claims, err := auth.UserFromContext(r.Context())
	if err != nil {
		return
	}
	audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "ai."+kind, kind, nil)
}
