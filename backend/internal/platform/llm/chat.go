/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package llm

import (
	"context"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/llm/gemini"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
)

// Generator is what every client here and the gemini client answer to.
type Generator interface {
	GenerateContent(context.Context, gemini.Request) (gemini.Response, error)
}

// The model each provider is asked when settings.AIModel is empty. Gemini's is
// the gemini client's own default.
var defaultModels = map[string]string{
	settings.AIProviderOpenAI:    "gpt-4o-mini",
	settings.AIProviderAnthropic: "claude-sonnet-4-5",
	settings.AIProviderDeepSeek:  "deepseek-chat",
	settings.AIProviderQwen:      "qwen-plus",
	settings.AIProviderHub:       HubModel,
}

// ChatModel is the model a provider is asked for. ai.model falls back to
// GEMINI_MODEL, which the compose files set on every deployment, so a provider
// switched in the console would otherwise be asked for a Gemini model by name.
func ChatModel(provider, model string) string {
	if provider != settings.AIProviderGemini && (model == "" || strings.HasPrefix(model, "gemini")) {
		return defaultModels[provider]
	}
	return model
}

// Chat builds the client for a provider. geminiBase is GEMINI_API_BASE; the
// others answer at their own fixed addresses.
//
// Here rather than in the copilot because both planes ask a model: the
// workspace copilot and the console's data warehouse, which may not import
// each other.
func Chat(provider, geminiBase, key, model string) Generator {
	model = ChatModel(provider, model)
	switch provider {
	case settings.AIProviderOpenAI:
		return NewOpenAI(OpenAIBase, key, model)
	case settings.AIProviderDeepSeek:
		return NewOpenAI(DeepSeekBase, key, model)
	case settings.AIProviderQwen:
		return NewOpenAI(QwenBase, key, model)
	case settings.AIProviderHub:
		return NewOpenAI(HubAPIBase, key, model)
	case settings.AIProviderAnthropic:
		return NewAnthropic(AnthropicBase, key, model)
	}
	return gemini.NewClient(geminiBase, key, model)
}
