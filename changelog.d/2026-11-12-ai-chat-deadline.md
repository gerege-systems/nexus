### Fixed — Туслахын хүсэлт серверийн write deadline-аас өмнө дуусдаг болсон (2026-11-12)

- **Юу:** загвар асуудаг таван маршрут (`POST /api/v1/ai/copilot`, `/chat`, `/stt`, `/tts`,
  `/translate`) хүсэлт бүрд нэг нийт төсөвтэй болов — `ai.RequestTimeout` = 30 с. Handler-ийн
  эхний мөрөөс тоолж, загварын бүх тойрог, давталт, tool ба connector-ийн дуудлагыг нэг context
  deadline хамарна. Төсөв дуусвал handler ажлаа зогсоож `502` + код `ai_unavailable` хариулна
  (клиент үүнийг аль хэдийн монгол/англиар харуулдаг); шалтгаан логт нэг мөр —
  `the assistant ran out of time to <үйлдэл>`, хүсэлтийн `request_id`-тай. Бусад алдааны мөр ч
  одоо хүсэлтийн context-той бичигдэнэ.
- **Яагаад:** серверийн write deadline 40 с, харин `/ai/chat` синхрон бөгөөд хязгааргүй байсан:
  4 хүртэл тойрог, тойрог бүр 3 оролдлого × 60 с, дээр нь connector тус бүр 20 с. 40 с-ээс удсан
  хариу сокет дээр алга болж (хөтөч nginx-ийн 502-ыг авна), write deadline хүсэлтийн context-ийг
  цуцалдаггүй тул handler үргэлжлүүлэн загвараас асууж, хэн ч хүлээж авахгүй хариунд token,
  квот зарцуулдаг байв. e-ID poll, HSM хоёрт ийм хязгаар, тест байсан; LLM замд байгаагүй.
- **Хаана:** `backend/internal/workspace/ai/handlers.go` (`RequestTimeout`, `bounded`),
  `backend/internal/workspace/ai/fail.go`, тестүүд `backend/internal/workspace/ai/deadline_test.go`
  ба `backend/internal/server/timeouts_test.go`; баримт [AI](../docs/systems/AI.md)
  («Хүсэлтийн нийт төсөв»), үүнтэй хамт `knowledge/pack.json`. Migration, API-ийн хэлбэр,
  frontend өөрчлөгдөөгүй; stream нэмээгүй.
- **Хэрхэн шалгасан:** `TestTheAssistantGivesUpBeforeTheWriteDeadline` — `ai.RequestTimeout`
  write deadline-аас 5 с-ээс бага зайтай болбол унана. `TestASlowModelIsAnsweredWithATimeoutNotWaitedFor`
  — хариулдаггүй загвартай таван handler тус бүр төсөв дотроо `502 ai_unavailable` өгч, загварыг
  нэг л удаа асууж, нэг л мөр лог бичиж, хариунд дотоод алдааны текст оруулахгүй.
  `TestTheBudgetCoversEveryRoundOfARequest` — дуудлага бүр нь хурдан боловч tool асуусаар байдаг
  загвар бүх тойргоо гүйцээхгүй. Хязгаарыг түр авч хаяхад гурван тест гурвуулаа унасан.
  `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...` цэвэр. DB шаардсан тестүүд
  локалд ажиллаагүй (CI дээр ажиллана).
- **Үлдсэн:** 30–40 с-д багтаж ирдэг байсан хариу одоо `502` болно — практикт хэдэн хүсэлт 30 с
  давдгийг прод-ын `external_request_duration_seconds`-ээс хэмжээгүй. Context-ийг үл хэрэгсдэг
  app-ын tool (`nexus.AssistantTool.Call`) төсвөөс цааш ажиллаж болно — платформын өөрийн
  дуудлагууд (загвар, DB, MCP connector) бүгд context дагадаг. Консолын `dwh` асуулт
  (`internal/console/dwh/ask.go`) мөн загварыг синхрон дууддаг бөгөөд энэ засварт ороогүй.
- **Review-ийн дараа:** `GET /api/v1/ai/stock-forecast` (`HandleAIForecast`)-ийг шалгасан — загвар
  дууддаггүй, app-ын `stock_forecast` tool-ийг шууд дууддаг (энэ репод тийм app байхгүй тул 404),
  тиймээс `bounded` төсөв тавиагүй; зөвхөн 500-ийн шалтгааныг логлодог болсон.
