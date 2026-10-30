### Removed — Wallet ба mini app консолын дэлгэц цөмөөс гарав (2026-10-30)

- **Юу:** `mn.gerege.bank` (Gerege Wallet) ба `mn.gerege.miniapp` (mini app-ын хөгжүүлэгчийн консол, төлбөр,
  review дараалал)-ын бүх дэлгэц, клиент, орчуулга, тест цөмөөс устав: `/apps/bank`, `/apps/miniapp`,
  `/account/wallet`, `/account/miniapps`, `/dev/miniapp`, нийтийн төлбөрийн `/pay/*` хуудас (ба AASA-ийн `/pay/*`,
  `BRAND_IOS_APP_URL`). Хүний гэрийн хэтэвчийн картууд, «Гүйлгээ» таб, mini app-ын мөр, mobile шугамын «Хэтэвч»
  таб ба дэлгэц, хөгжүүлэгчийн тоймын «Mini апп ба төлбөр» карт хамт гарав.
- **Яагаад:** Wallet нь App Store-оос суудаг бие даасан mini app болж тусдаа репод хөгжинө.
- **Үлдсэн:** ерөнхий mini app хост — `/apps/ext/[slug]`, `POST /miniapps/{slug}/launch`, guest протокол,
  `miniapp-sdk.js`, embed шугам ([Mini app](../docs/MINI_APPS.md)). `launchMiniApp` клиент
  `frontend/src/shared/miniapp-launch.ts` руу шилжив.
- **Native:** iOS, Android-ын доод табаас «Хэтэвч» хасагдав (Нүүр · Баримт · Скан · Апп).
- **Анхаар:** geregeapp.mn (`app-gerege-nexus`) энэ цөмийн `web` образыг ашигладаг тул шинэ образ руу шилжвэл
  bank, miniapp-ын дэлгэцгүй болно.
- **Шалгасан:** `tsc`, `eslint`, `vitest` (бүтэн), `next build`, Android unit тест, iOS build, `go build`,
  `go test ./internal/workspace/pushtokens/...`.
