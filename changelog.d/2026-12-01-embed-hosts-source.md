### Added — `host.Options.EmbedHosts`: апп дотор нээх host-ууд өгөгдлийн сангаас, дахин асаалтгүй (2026-12-01)

- **Юу:** distribution апп дотор нээх платформуудын жагсаалтыг (`EMBED_HOSTS`-ийн JSON) буцаах функцээ
  `host.Options.EmbedHosts`-д өгнө. Цөм embed нэвтрэлт бүрт (`POST /api/v1/auth/embed/exchange`) түүнийг асууж,
  хариу өөрчлөгдсөн үед л дахин parse хийнэ — консолоос батлагдсан host цөмийг дахин асаахгүйгээр ажиллана.
  Өөрчлөгдөөгүй host-ийн verifier (JWKS, Teams tenant-ын кэш) хадгалагдана. Функц өгөөгүй бол `EMBED_HOSTS`.
- **Яагаад:** distribution (esign-platform) `.env`-ээр тохируулахаа больж, host-уудаа өгөгдлийн санд хадгалан
  консолоос баталдаг болсон; өмнө нь цөм `EMBED_HOSTS`-ийг зөвхөн асахдаа уншдаг тул шинэ host дахин асаахыг
  шаарддаг байв.
- **Хаана:** `internal/workspace/identity/embed.go` (`SetEmbedHosts`, `embedCache`), `identity.go`,
  `internal/server/run.go` (`Options.EmbedHosts`); баримт [MINI_APPS.md](../docs/MINI_APPS.md#host-ийг-бүртгэх--embed_hosts),
  [MODULES.md](../docs/MODULES.md).
- **Шалгасан:** `TestEmbedHostsSource` — эх сурвалж шинээр нэрлэсэн host 404-ээс 401 болно (танигдсан, токен
  татгалзсан), хассан host дахин 404, өөрчлөгдөөгүй эх сурвалж дахин parse хийгдэхгүй, функцгүй үед `EMBED_HOSTS`.
