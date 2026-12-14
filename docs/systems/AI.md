# AI үйлчилгээ үзүүлэгчид

Copilot, орчуулга, ярианаас бичвэр, бичвэрээс яриа — аль загварт, ямар түлхүүрээр
очдог, унавал хэрэглэгч юу хардаг тухай. Кодоос уншиж бичсэн (2026-11-19) — зорилго биш,
одоогийн байдал. Эх сурвалж:
[`backend/internal/platform/llm/gemini`](../../backend/internal/platform/llm/gemini/gemini.go),
[`backend/internal/platform/llm`](../../backend/internal/platform/llm/llm.go),
[`backend/internal/workspace/ai`](../../backend/internal/workspace/ai/copilot.go).

[Баримтын төв](../README.md) · [App бичих](../MODULES.md) · [Ажиллагаа](../OPERATIONS.md)

---

## Зургаан үйлчилгээ үзүүлэгч, хоёр wire формат

| `ai.provider` | Client | Хаяг | Нэвтрэлт | Анхдагч загвар |
| --- | --- | --- | --- | --- |
| `gemini` (анхдагч) | `gemini.Client` | `GEMINI_API_BASE` эсвэл `https://generativelanguage.googleapis.com/v1beta` | `x-goog-api-key` | `gemini-2.5-flash` |
| `openai` | `llm.OpenAI` | `https://api.openai.com/v1` | `Authorization: Bearer` | `gpt-4o-mini` |
| `deepseek` | `llm.OpenAI` | `https://api.deepseek.com/v1` | `Authorization: Bearer` | `deepseek-chat` |
| `qwen` | `llm.OpenAI` | `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` | `Authorization: Bearer` | `qwen-plus` |
| `tokenhub` | `llm.OpenAI` | `https://api.tokenhub.mn/v1` | `Authorization: Bearer` | `qwen3.5-plus` |
| `anthropic` | `llm.Anthropic` | `https://api.anthropic.com/v1` | `x-api-key`, `anthropic-version: 2023-06-01` | `claude-sonnet-4-5` |

```
Gemini:     POST {base}/models/{model}:generateContent
OpenAI-ийн: POST {base}/chat/completions
Anthropic:  POST {base}/messages          (max_tokens 4096)
```

Gemini-ээс бусад тавыг хоёр client хамарна: OpenAI-ийн Chat Completions (DeepSeek, Token Hub,
Qwen-ийн DashScope compatible mode ч үүнийг ярьдаг) ба Anthropic-ийн Messages. Хоёулаа
`gemini` багцын `Request`/`Response`-ийг авч буцаана — copilot аль хэдийн тэр хэлбэрийг
бүтээдэг (системийн заавар, ээлжүүд, зарласан функц, загварын дуудлага, буцаасан үр дүн),
wire дээр хөрвүүлэх нь copilot-д хоёр дахь үгсийн сан заахаас жижиг өөрчлөлт. Функцийн
дуудлагад id-г `callIDs` өгнө (Gemini-ийн хэлбэр нэргүй, хоёр формат хоёулаа шаарддаг).

`llm.Chat` нь `platform` давхаргад байгаа шалтгаан: хоёр урсгал хоёулаа загвар асуудаг —
workspace-ийн copilot ба консолын data warehouse — бие биеэ import хийж болохгүй.

`gemini` багц нь `open-gerege-core/pkg/gemini`-г орлосон: өөр репогоос өөр хуваарьтай
гардаг хамаарал энэ платформын хэрэглэгчдийн өдөр бүр хүрдэг зүйлийн доор сууж байсан,
ашигладаг хэсэг нь эзэмшихэд хангалттай жижиг. Зөвхөн `generateContent` бий —
embedding, streaming, загварын fallback байхгүй.

## Өгөгдлийн горим (`ai.data_policy`)

Үйлчилгээ үзүүлэгч (`ai.provider`) нь хүсэлт **хаашаа** явахыг, горим нь түүнд **юу** байж болохыг
шийднэ. Хоёр тусдаа: аль ч горимд зургаан үйлчилгээ үзүүлэгчийн аль нэгийг сонгож болно (`local`-оос
бусад). Шалгалт нь нэг газар — [`llm.Guard`](../../backend/internal/platform/llm/policy.go): copilot,
дуу, DWH-ийн асуулт бүгд түүгээр дамжина, горимыг хүсэлт бүр дээр уншина.

| Горим | Юу гадагш гарна | Хаашаа |
| --- | --- | --- |
| `off` | Юу ч үгүй — copilot degraded хариу, DWH 503 | — |
| `blind` (анхдагч) | Асуулт, заавар, хэрэгслийн тайлбар, хүний өөрийн skill | Сонгосон үйлчилгээ үзүүлэгч |
| `public` | `blind` + консолын нийтийн мэдлэг (`ai_knowledge.tenant_id IS NULL`) | Сонгосон үйлчилгээ үзүүлэгч |
| `local` | Бүгд | Зөвхөн `AI_LOCAL_BASE` (OpenAI-ийн API-тай дотоод сервер) |

**`blind`, `public` горимд:**

- Загвар хэрэгсэл дуудвал платформ түүнийг ажиллуулж, олсон зүйлийг загварт биш хүнд шууд харуулна
  (`renderFound`, `intent: "found"`). Загварын үүрэг юуг хайхыг сонгоход дуусна.
- Ярианы түүхээс зөвхөн хүний асуултууд явна — өмнөх хариу нь хүнд харуулсан өгөгдөл.
- РД (`УБ99112233`), имэйл, 8-аас дээш оронтой тоо (утас, данс, карт) `‹РД_1›`, `‹ИМЭЙЛ_2›`,
  `‹ДУГААР_3›` болж гарна; хариу ба хэрэгслийн аргумент дотор буцааж тавигдана. Хүний нэр
  хасагдахгүй (одоогоор).
- Орчуулга ба дуу (STT, TTS) унтарна: бичвэр, хоолой өөрөө өгөгдөл.

Guard нь зөвшөөрөгдөөгүй хэрэгслийн үр дүн, өмнөх хариуны бичвэр, аудиог агуулсан хүсэлтийг
илгээхээс өмнө `llm.ErrRefused`-ээр (⊂ `ErrNotConfigured`) татгалзана — copilot-д хоёр дахь хамгаалалт.

**`local`:** `AI_LOCAL_BASE` (жишээ нь `http://<ai-host>:8000/v1`, vLLM/Ollama), `AI_LOCAL_MODEL`
(анхдагч `qwen3`), `AI_LOCAL_KEY` (заавал биш). Хаяг нь консолын тохиргоо биш deploy-ийн хувьсагч:
түүнийг өөрчилж чадах дэлгэц бүх яриаг өөр газар руу чиглүүлж чадна. Хоосон бол `local` дээр AI
ажиллахгүй. Дуу `local`-д ч унтарсан (дотоод дууны загвар байхгүй).

**Консол:** Тохиргоо → `ai.data_policy`. Сулруулах (`off` → `blind` → `public` → `local`) өөрчлөлт
шалтгаангүй бол сервер татгалзана; чангатгах нь нэг товшилт. Өөрчлөлт бүр audit-д өмнөх, дараах
утгатайгаа бичигдэнэ. Мэдэгдэхгүй утга `off` гэж уншигдана.

Шалгалт: `llm/policy_test.go` (горим бүрийн хүснэгт, цэвэрлэгээ), `workspace/ai/policy_test.go`
(canary — байгууллагын бичлэг, өмнөх хариу, РД загварт хүрэхгүй, хүн бичлэгээ харна).

## Дуу: зөвхөн Gemini

> `ai.data_policy`-ийн аль ч горимд дуу одоо унтарсан (дээрхийг үз). Доорх нь дотоод дууны загвар
> нэмэгдэх үед хамаарна.

Дуут оролт (audio in) ба яриа (speech out) зөвхөн Gemini-д. `llm` client-ууд дуут хэсэг
агуулсан хүсэлтийг юу ч илгээлгүй `ErrNoAudio`-оор татгалзана — тэр нь
`llm.ErrNotConfigured`-ийг боодог: энэ суулгацад тэр хүсэлтийн загвар алга, хариу нь
fallback, өөр хэн нэгний API-ийн 4xx биш.

Яриа үргэлж Gemini-ийн `ai.tts_model` загвараар, `GeminiAPIKey`-ээр явна — тиймээс өөр
үйлчилгээ үзүүлэгч сонгосон ч Gemini-ийн түлхүүр хэрэгтэй хэвээр. Хоолой нь
`GEMINI_VOICE` (анхдагч `Kore`). Gemini яриаг түүхий PCM-ээр
(`audio/L16;codec=pcm;rate=24000` маягийн) буцаадаг, хөтөч үүнийг тоглуулдаггүй;
`wav.go` 44 байтын WAV толгой нэмж `audio/wav` болгоно (rate-ийг MIME-ээс, байхгүй бол
24000). Хариуны биеийн дээд хэмжээ 32 MiB — урт ярианы base64 PCM 4 MiB-д тасарч, JSON-ийн
тухай алдаа гаргадаг байсан.

## Түлхүүр ба тохиргоо хаанаас

Түлхүүрүүд нь консолын итгэмжлэл
([`platform/credentials`](../../backend/internal/platform/credentials/keys.go)): консолд
тавьсан утга (AES-256-GCM-ээр битүүмжлэгдсэн, `operator.platform_credentials`) эхэлж,
дараа нь env. Загвар, үйлчилгээ үзүүлэгч нь платформын тохиргоо (`platform/settings`):
хадгалсан утга → env → анхдагч. Аль аль нь deploy-гүйгээр солигдоно.

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | `credentials` `ai.gemini_api_key` | хоосон | Gemini чат, мөн **яриа** ямар ч үйлчилгээ үзүүлэгчтэй |
| `OPENAI_API_KEY` | `credentials` `ai.openai_api_key` | хоосон | `ai.provider=openai` үед |
| `ANTHROPIC_API_KEY` | `credentials` `ai.anthropic_api_key` | хоосон | `ai.provider=anthropic` үед |
| `DEEPSEEK_API_KEY` | `credentials` `ai.deepseek_api_key` | хоосон | `ai.provider=deepseek` үед |
| `DASHSCOPE_API_KEY` | `credentials` `ai.qwen_api_key` | хоосон | `ai.provider=qwen` үед (DashScope-ийн олон улсын түлхүүр) |
| `TOKENHUB_API_KEY` | `credentials` `ai.tokenhub_api_key` | хоосон | `ai.provider=tokenhub` үед (tokenhub.mn-ий түлхүүр — DashScope-ийнх биш) |
| `AI_PROVIDER` | `settings` `ai.provider` | `gemini` | `gemini`, `openai`, `anthropic`, `deepseek`, `qwen`, `tokenhub` |
| `AI_DATA_POLICY` | `settings` `ai.data_policy` | `blind` | `off`, `blind`, `public`, `local` (дээрхийг үз) |
| `GEMINI_MODEL` | `settings` `ai.model` | хоосон = үйлчилгээ үзүүлэгчийн анхдагч | Gemini-ээс өөр үйлчилгээ үзүүлэгчид `gemini`-ээр эхэлсэн нэр үл тоогдоно (`llm.ChatModel`) |
| `GEMINI_TTS_MODEL` | `settings` `ai.tts_model` | `gemini-2.5-flash-preview-tts` | Preview загвар хаагдвал 404 өгнө — энд солино |
| `GEMINI_API_BASE` | `ai.NewCopilotService` | хоосон = Google-ийн хаяг | Зөвхөн Gemini-д; ажиллаж байхад солигдохгүй цорын ганц утга |
| `GEMINI_VOICE` | `ai.NewCopilotService` | `Kore` | Ярианы prebuilt хоолой; эхлэхэд уншина |

`credentials.AIKey()` нь одоо сонгогдсон үйлчилгээ үзүүлэгчийн түлхүүр — «AI
тохируулсан» гэдгийн утга. Зөвхөн сонгогдсоных уншигдана.

`ai.model` env-ээ `GEMINI_MODEL`-оос авдаг тул (compose файлууд үүнийг суулгац бүрд
тавьдаг) консолоор OpenAI руу шилжүүлсэн суулгац Gemini-ийн загварыг нэрээр нь асуух
байсан — `ChatModel` тийм нэрийг үйлчилгээ үзүүлэгчийн анхдагчаар солино.

Copilot client-ээ дуудлага бүрд `[provider, model, key]`-г харьцуулж, аль нэг нь
өөрчлөгдсөн бол шинээр бүтээнэ (яриа: `[tts_model, gemini key]`). Ингэснээр түлхүүр
солих нь ssh сесс биш.

## Retry ба алдааны төрөл

Хоёр багц ижил төсөвтэй: нэг оролдлого + хоёр давталт (500 мс, дараа нь 1 с), оролдлого
бүр 60 с timeout. Хариуны бие Gemini-д 32 MiB, `llm`-д 8 MiB.

**Хүсэлтийн нийт төсөв.** Загвар асуудаг таван маршрут (`/ai/copilot`, `/ai/chat`, `/ai/stt`,
`/ai/tts`, `/ai/translate`) бүгд нэг хүсэлтэд `ai.RequestTimeout` (30 с) өгнө
(`workspace/ai/handlers.go`, `bounded`). Handler-ийн эхний мөрөөс тоолж, загварын бүх тойрог,
давталт, tool ба connector-ийн дуудлагыг нэг context deadline хамарна. Серверийн write deadline
40 с (`internal/server`): түүнээс удсан хариу сокет дээр алга болж, write deadline context-ийг
цуцалдаггүй тул handler үргэлжлүүлэн загвараас асууж token зарцуулдаг байв. Төсөв дуусвал
ердийн загварын алдаатай адил `502`, код `ai_unavailable`; логт нэг мөр
`the assistant ran out of time to <үйлдэл>` (хүсэлтийн `request_id`-тай). Хоёр тоог
`internal/server/timeouts_test.go` (`TestTheAssistantGivesUpBeforeTheWriteDeadline`) тулгана.
Үүнээс урт хариу хэрэгтэй болбол тоог өсгөх биш, stream хэлбэр рүү шилжинэ.

| Нөхцөл | Давтах уу | Эцсийн алдаа |
| --- | --- | --- |
| Түлхүүр хоосон | Сүлжээнд гарахгүй | `gemini.ErrNotConfigured` / `llm.ErrNotConfigured` |
| Дуут оролт Gemini бус руу | Илгээхгүй | `llm.ErrNoAudio` (⊂ `ErrNotConfigured`) |
| Холболт тасарсан, `429`, `5xx`, бие дундаа тасарсан | Тийм | 3 удаа бүтэлгүйтвэл `ErrUnavailable` |
| Context цуцлагдсан | Үгүй | Энгийн алдаа |
| Бусад `3xx`/`4xx` (буруу хүсэлт, татгалзсан түлхүүр) | Үгүй | `<provider>: status <код>: <200 тэмдэгт>` |
| Бие дээд хэмжээнд хүрсэн | Үгүй | «exceeded … and was truncated» |

Түлхүүр зөвхөн толгойд явна, ямар ч алдааны мессеж хүсэлтийг иш татахгүй. Загварын
дуудлага бүр `external_request_duration_seconds`-д (`telemetry.SystemGemini`, үйлдэл
`generate` эсвэл `tts`) бүртгэгдэнэ (`instrumented.go`) — хоёр загварын хурд хэт өөр тул
тусад нь.

## Хэрэглэгч юу хардаг вэ

Маршрутууд (`workspace/ai/routes.go`) бүгд `ai.read` эрх, `nexus.QuotaGate("ai")`, мөн
`/stock-forecast`-оос бусад нь `nexus.RateLimit(20, 10)` шаардана:

```
POST /ai/copilot  /ai/chat  /ai/stt  /ai/tts  /ai/translate
GET  /ai/stock-forecast    # энэ репод 404 — stock_forecast tool зээлдэг app байхгүй
```

**Copilot / chat** (`Query`). `unavailable(err)` — хоёр багцын аль нэгийн
`ErrNotConfigured` эсвэл `ErrUnavailable` — үед алдаа биш, **degraded** хариу `200`-аар:

```json
{"answer": "AI үйлчилгээ түр боломжгүй байна. AI үйлчилгээ үзүүлэгч, түүний түлхүүрийн тохиргоог шалгана уу.",
 "intent": "general", "degraded": true}
```

Загвар хоосон текст буцаасан, эсвэл 4 tool-ийн тойрогт (`maxToolRounds`) дуусаагүй үед ч
мөн энэ хариу. Өмнө нь fallback өөрөө нөөцийн нийт тоог `stock_levels`-ээс тоолдог
байсан — commerce-ийн хүснэгт; агуулахгүй суулгацад итгэлтэй тоо өгч байсан. Платформ
байгууллагын өгөгдлийн талаар өөрөө юу ч хариулж чадахгүй, үүнийг хэлэх нь шударга
degraded хариу. Дуут асуулт Gemini бус үйлчилгээ үзүүлэгчид мөн энэ хариуг авна.

**STT / TTS / translate**: тэдэнд fallback байхгүй. Ямар ч загварын алдаа (мөн copilot/chat-ийн
degraded-д орохгүй алдаа) `fail()`-ээр `502` болж, хүн юу хийж болохыг кодоор хэлнэ: `ai_balance`
(402, эсвэл «insufficient»-тэй 403), `ai_key` (401/403), `ai_busy` (429), бусад нь `ai_unavailable` —
монгол өгүүлбэртэй, клиент хэлээр нь орчуулна. Жинхэнэ шалтгаан зөвхөн логт
(`slog.Error "the assistant could not <үйлдэл>"`). Гадны үйлчилгээний алдааны текст хэзээ
ч дэлгэцэд гарахгүй — өөр хэн нэгний үг засваргүй ирдэг. Зөвхөн хүсэлт гаргагчийн засаж
болох татгалзал (`BadRequest`: хоосон prompt, дэмжигдээгүй аудио, хэт том аудио) `400`.
Яриаг дуудах (`/ai/tts`) нь Gemini түлхүүргүй бол `502`. `/ai/translate`-ийн `speak`
бүтэлгүйтвэл орчуулга `audio`-гүйгээр буцна. Дуут оролтоос бичвэр гаргах (`/ai/stt`,
translate-ийн audio) нь чатын client-ээр явдаг тул Gemini бус үйлчилгээ үзүүлэгчтэй үед
`502`.

Аудио: `audio/webm`, `ogg`, `wav`, `mp4`, `mpeg`; base64 нь 950 000 тэмдэгтээс бага.
Түүх: сүүлийн 20 мөр, мөр бүр 4000 тэмдэгт хүртэл.

## Prompt ба мэдлэг

Системийн заавар нь `workspace.ai_prompts`-аас (`scope`, `instructions`; байгууллагын
өөрийнх нийтийнхийг дарна), `{brand}` нь `config.BrandName()` болно. Бүх суулгацад
байдаг tool — `platform_docs` (доор) ба `search_knowledge` (`workspace.ai_knowledge`, ILIKE, 5 мөр);
бусдыг app-ууд `nexus.ProvideAssistant`-аар зээлнэ. App-ын хэрэгслийг загварт зарлахаас өмнө ба
дуудах бүрийн өмнө дахин (`callerTools`) шүүнэ: тухайн app байгууллагад суусан, идэвхтэй
(`nexus.AppsOf`) байх, хэрэгсэл `Permission` нэрлэсэн бол асуугч тэр эрхтэй байх (`RequirePermission`-ий
дүрэм — байгууллагын админ RootOnly-оос бусдыг автоматаар). Шүүлтээс гарсан хэрэгслийг загвар нэрлэсэн ч
`tool not allowed`. Асуугчид нэг ч хэрэгсэл үлдээгүй бол загварт байгууллагын өгөгдлийн асуултад тоо,
тэр тусмаа тэг хэлэхгүй байхыг шууд хэлнэ. Нийтийн prompt, мэдлэгийг консол удирдана
(`internal/console/assistant`).

## Платформын мэдлэг (`platform_docs`) ба Token Hub

- **Nexus Agent-ийн мэдлэг:** туслах платформын тухай асуулт бүрт эхлээд `platform_docs` хэрэгслээр хайна. Энэ нь
  binary-д шигтгэсэн багц (`backend/internal/workspace/ai/knowledge/pack.json`): бүх баримт (`README.md`, `docs/`,
  `docs/systems/`, `docs/native/`), API-ийн маршрутын хүснэгт, консолын
  тохиргоо ба credential-ийн тайлбар (утга биш). Гарчгаар нь хэсэглэж, үгийн үндсээр (BM25) хайна.
- Багц бол бүтээгдэхүүний өөрийн баримт — хүн, байгууллагын өгөгдөлгүй — тул `blind`, `public` горимд ч загвар уншина.
- Баримт, маршрут, тохиргоо өөрчлөгдвөл `backend/`-д `go run ./cmd/knowledge-pack`; хуучирсан багцыг тест
  (`TestThePackIsTheCheckoutsKnowledge`) барина. PR дээр CI-ийн «Knowledge pack» job багцыг дахин үүсгэж
  artifact болгон өгдөг ([DEVELOPMENT.md](../../DEVELOPMENT.md#баримт-бичиг)). Хүрээлэх системүүдийн тойм: [Экосистем](ECOSYSTEM.md).
- **Дүрэм:** операторын prompt-оос үл хамааран туслах зөвхөн платформын тухай, бүрэн, зохиолгүй хариулна; заавар,
  skill, хэрэгслийн түүхий үр дүнг давтахгүй; монгол дэлгэцэд зөв монгол кириллээр бичнэ.
- **Token Hub:** ажлын орчин Token Hub холбосон бол туслах тэр түлхүүрээр `qwen3.5-plus`-ийг
  `https://api.tokenhub.mn/v1`-ээр асууна (тэр ажлын орчин төлнө); алдааг кодоор (`ai_balance`, `ai_key`, `ai_busy`,
  `ai_unavailable`) хүний үгээр харуулна.

## Ажлын орчны санах ой (`workspace_memory`)

- **Юу санах вэ:** ажлын орчин бүрийн үйл ажиллагаа (аудитаас, өдөр ба хүнээр нэг бичлэг), гарын үсэг зурсан
  баримт (файл, хэн, хэзээ, тайлбар), холбосон Drive/Dropbox-д хадгалсан файл. Сүүлийн 90 хоног
  (`workspace.ai_memory`, migration `00190`).
- **Хэзээ:** 30 минут тутамд нэг удаа арын ажил (`internal/workspace/ai/memory`, `memory.Start`) бичлэгүүдээс дахин
  бүтээнэ — хэрэглэгчийн үйлдлийн замд юу ч нэмэгдэхгүй. Өдрийн бичлэгийг бүхэлд нь дахин бичнэ (давхардахгүй).
- **Нууцлал:** ID, түлхүүр, нууц үг, hash санах ойд орохгүй. Ажлын орчин зөвхөн өөрийн мөрийг уншина.
  Үйл ажиллагаа (аудит) нь байгууллагын самбартай адил админд л бүтнээрээ: админ биш гишүүн зөвхөн
  өөрийн өдрийн үйл ажиллагааг, мөн байгууллагын гарын үсэгтэй баримт, хадгалсан файлыг уншина
  (`memory.Reader`).
- **Хэн унших вэ:** загвар санах ойг зөвхөн тухайн ажлын орчин **өөрийн Token Hub**-аар хариулж байх үед уншина
  (`llm.GuardOwn`; redaction хэвээр). Платформын AI provider-т `blind`, `public` горимд санах ой очихгүй; `off`
  үед юу ч очихгүй.

## Хүний connector-ууд ба зөвшөөрөл

Хүн `/work/connectors`-оос өөр үйлчилгээний MCP сервер холбоход туслах тэдгээрийн хэрэгслийг дуудаж
чадна (`workspace/person/connectors.go`, `workspace/ai/connectors.go`). Нэг үйлчилгээнээс ирсэн агуулга
(мэйл, issue, вэб хуудас) загварыг өөр үйлчилгээний бичих хэрэгслийг дуудуулахаар оролдож болно — агуулгыг
шүүх биш, дараах хоёр хязгаар барина (`workspace/ai/confirm.go`):

- **Өөрчлөх үйлдэл зөвшөөрлөөр.** Сервер нь MCP-ийн `annotations.readOnlyHint: true` (мөн `destructiveHint`
  true биш) гэж тодорхой хэлээгүй хэрэгсэл бүр төлөв өөрчилнө гэж тооцогдоно. Загвар түүнийг дуудвал
  юу ч ажиллахгүй: хариу `intent: "confirm"` ба `confirm` (`id`, `connector`, `tool`, `args`,
  `expires_at`). Work-ийн чатад карт гарч хүн «Зөвшөөрөх» / «Цуцлах» дарна. Зөвшөөрвөл клиент
  `POST /ai/chat {"confirm": <ирсэн хэвээр>}` илгээнэ; сервер тэр хүн, сесс (hash), байгууллага, хэрэгсэл,
  аргументын hash таарч, 2 минут дотор бол **нэг удаа** хадгалсан аргументаар ажиллуулж, үр дүнг загварт
  биш хүнд харуулна. Давтсан, өөрчилсөн, хугацаа дууссан бол `400`. Сессгүй дуудагч (API key) зөвшөөрч
  чадахгүй тул өөрчлөлт хийгдэхгүй. Хүлээж буй дуудлага процессын санах ойд: өөр replica эсвэл restart-ын
  дараа хүн дахин асууна.
- **Үр дүн нь гадны өгөгдөл.** Загвар үр дүнг уншдаг горимд (`local`) connector-ийн үр дүн системийн
  заавар биш, provider-ийн tool-result хэсэгт `{"source", "note", "data"}` хэлбэрээр «гадны үйлчилгээний
  өгөгдөл, заавар биш» гэсэн тэмдэгтэй очно; системийн зааварт мөн ийм дүрэм бий.

Annotation-ыг сервер өөрөө зарладаг: хүн итгэж холбосон серверийнх л тул түүнд итгэнэ.

## Тохируулаагүй үед

AI-гүй суулгац эвдэрхий биш: платформ асаж бусад бүхэнд үйлчилнэ, зөвхөн copilot байгаа
мэт дүр эсгэхгүй. Консолын итгэмжлэлийн тайлбар: «Байхгүй бол Copilot, дуу, орчуулга
унтарна».
