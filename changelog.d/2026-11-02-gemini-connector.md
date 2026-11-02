### Fixed — Gemini вэб апп Nexus-тэй холбогдоно (2026-11-02)

- Gemini (gemini.google.com → Connected Apps → Custom apps) OAuth-ийн буцах хаягаа
  `oauth-redirect.googleusercontent.com/r/…` дээр авдаг тул `/oauth2/register` түүнийг татгалздаг байв.
  Тэр хостыг туслахуудын callback-ийн жагсаалтад нэмсэн
  (`backend/internal/workspace/ssoprovider/connector.go`).
- Шалгалт: бүртгэлийн дүрмийн тест.
