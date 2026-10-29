package ai

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// Nothing to ask is the caller's mistake: 400 in words, not a 502 that blames
// the assistant and an error line in the log.
func TestABlankPromptIsTheCallersToFix(t *testing.T) {
	_, err := NewCopilotService(nil).Query(context.Background(), CopilotRequest{Prompt: "   "})
	var visible requestError
	if err == nil || !errors.As(err, &visible) {
		t.Errorf("a whitespace prompt failed as %v, not as a request error", err)
	}
}

// Translating nothing never reaches the model.
func TestTranslatingNothingIsRefused(t *testing.T) {
	s := &Service{copilot: NewCopilotService(nil)}
	r := httptest.NewRequest(http.MethodPost, "/ai/translate", strings.NewReader(`{"text":"  ","target_lang":"en"}`))
	w := httptest.NewRecorder()
	s.HandleAITranslate(w, r)
	if w.Code != http.StatusBadRequest {
		t.Errorf("an empty translation answered %d", w.Code)
	}
}
