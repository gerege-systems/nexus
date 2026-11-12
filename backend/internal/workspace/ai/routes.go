/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ai

import (
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
)

// Routes are AI Copilot, Speech, Translation & Forecasting, inside the
// authenticated group.
//
// The lines are as they were in service.go, one nexus.RateLimit call per route.
// Which bucket that is belongs to the platform's limiter, not to this file:
// The platform rate limiter (internal/server/app) hands out one bucket per budget, so the five share it.
func (s *Service) Routes(r chi.Router, permissions nexus.PermissionStore) {
	// The store that also says which app tools a caller holds the permission
	// for (CopilotService.callerTools). Set here, before any request is served.
	s.copilot.permissions = permissions
	r.Route("/ai", func(air chi.Router) {
		air.With(nexus.RequirePermission(permissions, "ai.read"), nexus.RateLimit(20, 10), nexus.QuotaGate("ai")).Post("/copilot", s.HandleAICopilot)
		air.With(nexus.RequirePermission(permissions, "ai.read"), nexus.RateLimit(20, 10), nexus.QuotaGate("ai")).Post("/chat", s.HandleAIChat)
		air.With(nexus.RequirePermission(permissions, "ai.read"), nexus.RateLimit(20, 10), nexus.QuotaGate("ai")).Post("/stt", s.HandleAISTT)
		air.With(nexus.RequirePermission(permissions, "ai.read"), nexus.RateLimit(20, 10), nexus.QuotaGate("ai")).Post("/tts", s.HandleAITTS)
		air.With(nexus.RequirePermission(permissions, "ai.read"), nexus.RateLimit(20, 10), nexus.QuotaGate("ai")).Post("/translate", s.HandleAITranslate)
		// 404 in this repository: no in-repo app lends a stock_forecast
		// tool. Kept for a distribution whose app does (nexus.ProvideAssistant;
		// docs/MODULES.md).
		air.With(nexus.RequirePermission(permissions, "ai.read"), nexus.QuotaGate("ai")).Get("/stock-forecast", s.HandleAIForecast)
	})

	// The assistant's shared prompts and its knowledge moved to the
	// console for the same reason: the model, its instructions and the
	// corpus belong to the deployment, and an organisation editing the
	// shared prompt was editing what every other organisation would be
	// answered with. See internal/console/assistant.
}
