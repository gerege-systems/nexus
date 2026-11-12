### Security — Telegram-ийн launch payload 24 цаг биш, 5 минут хүчинтэй (2026-11-12)

- **Юу:** `POST /api/v1/auth/embed/exchange` Telegram host-ийн `initData`-г `auth_date`-ээс хойш
  5 минутын дотор л хүлээн авна (`telegramMaxAge`); серверийн цагаас урагш 1 минут хүртэлх зөрүүг
  тэвчинэ (`telegramClockSkew`). Гарын үсгийн шалгалт (HMAC, тогтмол хугацаатай харьцуулалт)
  өөрчлөгдөөгүй. Хугацаанаас гадуурх payload урьдын адил дэлгэрэнгүйгүй 401 авна.
- **Яагаад:** launch payload бол нэвтрэх эрх. Нэг өдрийн турш хүчинтэй байсан нь нэг удаа
  ашиглагдсан payload-ыг хожим дахин ашиглах цонхыг шаардлагагүй урт болгож байв. Launch нь хуудас
  нээгдэх мөчид л солигддог тул минут хангалттай.
- **Хэрэглэгчид мэдэгдэх өөрчлөлт:** Telegram дотор session дуусвал (идэвхгүй 90 минут / нийт 12 цаг)
  хуудас хадгалсан `initData`-гаар дахин нэвтэрч чадахгүй — «Нэвтрэх боломжгүй» дэлгэц гарна; mini
  app-ыг хааж дахин нээхэд Telegram шинэ payload гарын үсэглэнэ. Nexus/OIDC ба Teams host-д өөрчлөлт
  байхгүй (тэд шинэ токен авдаг).
- **Хаана:** [`embed.go`](../backend/internal/workspace/identity/embed.go) (`telegramMaxAge`,
  `telegramClockSkew`, `verifyTelegramInitData`), [`MINI_APPS.md`](../docs/MINI_APPS.md) (хоёр өгүүлбэр).
  Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`embed_test.go`](../backend/internal/workspace/identity/embed_test.go): хязгаарын хоёр тал (яг
  5 минут — хүлээн авна, +1 секунд — татгалзана), ирээдүйн зөрүүний хоёр тал, `auth_date`-гүй payload.
- **Үлдсэн:** frontend (`shared/miniapp-guest.ts`, `/embed` хуудас) Telegram-д хуучин payload-ыг дахин
  илгээсээр байна — 401 авмагц «mini app-ыг дахин нээнэ үү» гэж хэлдэг болгох нь тусдаа ажил.
  Ашиглагдсан payload-ыг бүртгэж нэг удаагийн болгох нь хүснэгт шаардах тул хийгээгүй.
