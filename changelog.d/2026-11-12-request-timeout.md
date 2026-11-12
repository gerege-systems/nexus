### Fixed — `request()` хариугүй дуудлагыг 60 секундэд орхиж, сүлжээний мөрөөр хэлдэг болсон (2026-11-12)

- **Юу:** `frontend/src/shared/api/request.ts` дуудлага бүрд `AbortController`-оор хугацаа тавина:
  анхдагч `REQUEST_TIMEOUT_MS` = 60 с, дуудлага бүр `timeout: <мс>`-ээр өөрийнхийг, `timeout: false`-аар
  хугацаагүйг сонгоно. Хугацаа дуусвал `TimeoutError` шидэгдэж, `describeError` түүнийг
  `base.error.network` («Сүлжээнд холбогдсонгүй…») мөрөөр хэлнэ — дуудагчийн өөрийн цуцлалт
  (`AbortError`) хэвээр, шалтгаантайгаа дамжина.
- **Яагаад:** хариу өгөхгүй холболт (чимээгүй болсон сүлжээ, холболтыг барьсан proxy) дээр дэлгэц
  ачааллын тэмдэгтэйгээ үүрд үлддэг байв (frontend-ийн шинжилгээ, R11).
- **Яагаад 60 с:** API-ийн өөрийн бичих хугацаа 40 с (`backend/internal/server/run.go` `writeTimeout` =
  e-ID-ийн long poll 25 с + 15 с; туслахын хариу дотроо 30 с-д дуусна), хугацааг сунгадаг handler байхгүй.
  Тиймээс сервер үргэлж түрүүлж хариулна, эсвэл холболтоо хаана — клиент хэзээ ч серверээс өмнө
  бууж өгөхгүй. Цаг хариу **эхлэхэд** (толгой ирэхэд) зогсоно: урт таталт (PDF, тайлангийн экспорт)
  таслагдахгүй.
- **Хугацаагүй дуудагчид (`timeout: false`):** файл илгээдэг дөрөв — `esign.upload`, `esign.signFile`,
  `esign.saveToConnector`, `integrations.driveUpload` (илгээх хугацаа нь хүний сүлжээнийх); сервер
  талын дөрөв — `fetchStorefrontOnServer`, `siteStateOnServer`, `consoleURLOnServer`,
  `/.well-known/oauth-authorization-server` (signal-тай fetch-ийг React нэг render дотор давхардуулж
  нэгтгэдэггүй тул хуучин хэвээр нь үлдээв). `timeout: false` үед fetch-д signal огт нэмэгдэхгүй.
- **Хаана:** `frontend/src/shared/api/request.ts`, `frontend/src/shared/api/error.ts`,
  `frontend/src/features/esign/api.ts`, `frontend/src/features/integrations/api.ts`,
  `frontend/src/features/store/storefront.ts`, `frontend/src/shared/setup.ts`,
  `frontend/src/app/.well-known/oauth-authorization-server/route.ts`, тест: `frontend/tests/request.test.ts`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (vitest хуурамч цагтай: анхдагч хугацаа, өөрийн
  хугацаа, `false`, хариу эхлэхэд цаг зогсох, дуудагчийн цуцлалт; tsc). Дуудагчдыг ангиллаар уншсан:
  upload (multipart 4), туслах/AI, тайлан ажиллуулах/экспорт, гарын үсэг (e-ID poll, HSM), blob таталт.
- **Үлдсэн:** сервер талын дөрвөн дуудлага хугацаагүй хэвээр (унтарсан backend дээр SSR хүлээнэ);
  хариуны биеийг унших үе хугацаагүй (толгой ирсний дараа гацсан бие).
