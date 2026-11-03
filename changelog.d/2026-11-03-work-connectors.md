### Added — «Холболт»: гадны үйлчилгээний MCP серверүүд AI туслахад (2026-11-03)

- **Юу:** `/work/connectors` нь Зах ба Суулгасан хэсэгтэй, ангиллаар (систем, харилцаа, дизайн, төсөл, мэдлэг,
  хөгжүүлэлт, төлбөр). Сан: Canva, Figma, Linear, Atlassian, Notion, Sentry, Vercel, Stripe, Intercom (OAuth),
  DeepWiki, Cloudflare Docs (нэвтрэлтгүй); Browser, Computer Use, macOS Apps нь ширээний аппаар (одоогоор зөвхөн
  жагсаалтад). Хүн өөрийн MCP хаягийг (заавал биш токентой) нэмж болно. Туслах асаалттай, холбогдсон холболтуудын
  хэрэгслийг харж, дуудна.
- **Нэвтрэлт:** MCP-ийн authorization-ийн дагуу — protected-resource ба authorization-server metadata, client-ийн
  динамик бүртгэл (RFC 7591), PKCE; буцах хуудас `/work/connectors/callback`. Токенууд
  `INTEGRATION_ENCRYPTION_KEY`-ээр шифрлэгдэж, хугацаа дуусахад сэргэнэ. **Энэ түлхүүргүй суулгацад OAuth холболт
  ажиллахгүй** — тохиргоонд нэмэх шаардлагатай.
- **Аюулгүй байдал:** хүний оруулсан хаяг руу зөвхөн интернэтээр холбогдоно — дотоод сүлжээг dial үед хориглодог
  хамгаалалт `internal/platform/netguard` руу шилжиж, webhook ба холболт хоёулаа түүгээр явна.
- **Хаана:** migration 00184 (`registry.person_connectors`), `internal/platform/mcpclient`,
  `internal/workspace/person/{connectors,connector_oauth,connector_catalog}.go`, `internal/workspace/ai/connectors.go`,
  `frontend/src/features/work/connectors.tsx`.
- **Шалгасан:** `person/connectors_db_test.go` (өөрийн хаяг; хуурамч сервертэй бүтэн OAuth урсгал),
  `mcpclient_test.go` (JSON ба event-stream), `ai/connectors_test.go`, `tests/work-connectors.test.tsx`, локал дээр
  DeepWiki холбогдсон.
