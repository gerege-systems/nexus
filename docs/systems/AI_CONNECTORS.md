# AI туслахаас Nexus руу илгээх (MCP)

Хүн Claude, ChatGPT эсвэл Gemini-д ямар нэг зүйл хийлгээд «үүнийг Nexus руу явуул» гэж хэлэхэд
тэр нь хүний өөрийн Nexus-ийн «AI-аас ирсэн» (`/account/received`) хэсэгт ирж, хонхонд мэдэгдэл
гарна. Туслахууд Model Context Protocol (MCP)-ийг ярьдаг. Nexus нь MCP сервер, нэвтрэлт нь
платформын өөрийн OAuth сервер ([Платформ өөрөө IdP](../IDENTITY.md#платформ-өөрөө-idp)).

[Баримтын төв](../README.md) · [AI үйлчилгээ үзүүлэгчид](AI.md) · [Танилт ба эрх](../IDENTITY.md)

---

## Холбох

Хаяг нь `MCP_HOST` тохируулсан бол тэр хостын `/mcp` (nexus.gerege.net дээр
`https://mcp.nexus.gerege.net/mcp`), үгүй бол `SSO_ISSUER` + `/api/v1/mcp`. Хүн үүнийг «AI-аас ирсэн»
хуудаснаас хуулна (`GET /api/v1/mcp/metadata`-ийн `connect_url`).

**Өөрийн хост (`MCP_HOST`).** Backend ба frontend хоёуланд нь тохируулна. Edge (`mcp.<домэйн>.conf`):
`/` → frontend — танилцуулга ба туслах тус бүрийн холбох заавар (`app/(public)/assistants`,
`frontend/src/features/received/mcp-landing.tsx`; `proxy.ts` нь `/`-ийг тэр хуудас руу rewrite
хийнэ); `= /mcp`, `/.well-known/oauth-protected-resource`, `/api/` → backend. API тэнд `POST /mcp`
ба metadata-д хариулж, `resource` нь тэр хостын `/mcp`. Нэвтрэлт үндсэн хост дээрээ (`SSO_ISSUER`)
хэвээр; `/api/v1/mcp` ч ажилласаар.

| Туслах | Хаана нэмэх |
| --- | --- |
| Claude (claude.ai, desktop) | Settings → Connectors → Add custom connector |
| ChatGPT | Settings → Apps → Advanced settings → Developer mode, дараа нь Create app (OAuth) |
| Gemini CLI | `gemini mcp add --transport http nexus <хаяг>`, дараа нь `/mcp auth nexus` |
| Claude Code | `claude mcp add --transport http nexus <хаяг>` |

Gemini вэб апп өөрийн connector нэмэхийг одоогоор дэмждэггүй.

Анх холбоход туслах Nexus-ийн нэвтрэх хуудсыг нээнэ: хүн нэвтэрч, зөвшөөрлийн дэлгэц дээр
«Таны Nexus руу зүйл илгээх» (`nexus.send`) эрхийг өгнө. Түүнээс хойш туслах refresh token-оор
холбоотой үлдэнэ (30 хоног, эргэлттэй).

## Урсгал

```
Туслах → POST /api/v1/mcp              401 + WWW-Authenticate: resource_metadata=…/api/v1/mcp/metadata
       → GET  /api/v1/mcp/metadata     authorization_servers: [SSO_ISSUER]          (RFC 9728)
       → GET  /.well-known/oauth-authorization-server  (Next → API-ийн openid-configuration, RFC 8414)
       → POST /oauth2/register         client_id (RFC 7591)
       → /oauth2/auth → нэвтрэх, зөвшөөрөх → /oauth2/token  (PKCE заавал)
       → POST /api/v1/mcp  tools/call send_to_nexus {title, content}
```

Бүх зам нь proxy-д аль хэдийн байгаа `/api/`, `/oauth2/`, `/.well-known/openid-configuration`
дээр, эсвэл Next.js-ээр дамждаг тул distribution-ийн nginx-д шинэ мөр нэмэх шаардлагагүй.

## Хэрэгсэл

Ганц хэрэгсэл: `send_to_nexus`, оролт нь `title` (200 тэмдэгт хүртэл), `content` (markdown,
200 000 тэмдэгт хүртэл). Хариу нь ирсэн зүйлийн холбоос. MCP endpoint нь stateless JSON-RPC
(`initialize`, `ping`, `tools/list`, `tools/call`); SSE, session байхгүй.

## Хадгалалт

`registry.person_received` (migration 00179): хүнийх, `user_id`-аар RLS-тэй, бүртгэл устахад
хамт устна. `source` нь илгээсэн туслахын бүртгэсэн нэр. Хүн хуудаснаас уншиж, хуулж, устгана
(`GET/DELETE /api/v1/me/received/{id}`); нээхэд уншсан болно.

## Аюулгүй байдал

- **Бүртгэл нээлттэй, гэхдээ явцуу.** `/oauth2/register` нь зөвхөн туслахуудын өөрсдийн
  callback-ийг (`claude.ai`, `claude.com`, `chatgpt.com`, `chat.openai.com`, https) эсвэл
  loopback-ийг (`localhost`, `127.0.0.1`, CLI-д) хүлээж авна. Код өөр газар очихгүй.
  Хязгаар нь `/oauth2/token`-ийн budget.
- **Эрх тогтмол.** Ийм client (`mcp_` угтвартай) юу ч хүссэн `openid profile offline_access
  nexus.send` л авна: байгууллагын өгөгдөлд хүрэхгүй.
- **Token.** `nexus.send`-гүй, хугацаа дууссан, цуцлагдсан эсвэл идэвхгүй бүртгэлийн token
  401 авна. Client нь үүсгэн байгуулагч байгууллагынх болж бүртгэгдэнэ.

Код: `backend/internal/workspace/ssoprovider/connector.go`,
`backend/internal/workspace/person/received.go`, `frontend/src/features/received/`.
