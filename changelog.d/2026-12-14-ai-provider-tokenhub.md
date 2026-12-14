### Added — AI үйлчилгээ үзүүлэгч «tokenhub»: платформ өөрийн Token Hub түлхүүрээр асууна (2026-12-14)

- **Юу:** `ai.provider`-т зургаа дахь сонголт `tokenhub`, түүний түлхүүр `ai.tokenhub_api_key`
  (env `TOKENHUB_API_KEY`) консолын «Тохиргоо, түлхүүр → AI»-д. Хаяг `https://api.tokenhub.mn/v1`
  (OpenAI-ийн Chat Completions), анхдагч загвар `qwen3.5-plus`; өөр загварыг `ai.model`-оор.
- **Яагаад:** tokenhub.mn-ий түлхүүрийг «Qwen (DashScope)» нүдэнд тавихад ажилладаггүй — `qwen` нь
  `dashscope-intl.aliyuncs.com` руу хатуу заасан, Token Hub-ийн түлхүүрийг тэнд танихгүй. Token Hub
  өмнө нь зөвхөн байгууллага өөрөө холбосон үед (холбогч, OAuth) асуугддаг байв.
- **Хаана:** `internal/platform/settings/keys.go` (`AIProviderHub`), `internal/platform/credentials/keys.go`
  (`HubAPIKey`), `internal/platform/llm` (`Chat`, `HubModel`), `frontends/*/src/shared/i18n/addons/cp.ts`,
  [docs/systems/AI.md](../docs/systems/AI.md), `pack.json`.
- **Хэрхэн шалгасан:** `go test ./internal/platform/... ./internal/workspace/ai/...` (`provider_test.go`:
  tokenhub сонгоход `llm.OpenAI`, загварын анхдагч). Жинхэнэ түлхүүрээр дуудаж үзээгүй.
- **Үлдсэн:** дуу хоолой, дуут асуулт Gemini-д хэвээр (`GEMINI_API_KEY`).
