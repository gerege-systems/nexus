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
`frontends/classic/src/features/received/mcp-landing.tsx`; `proxy.ts` нь `/`-ийг тэр хуудас руу rewrite
хийнэ); `= /mcp`, `/.well-known/oauth-protected-resource`, `/api/` → backend. API тэнд `POST /mcp`
ба metadata-д хариулж, `resource` нь тэр хостын `/mcp`. Нэвтрэлт үндсэн хост дээрээ (`SSO_ISSUER`)
хэвээр; `/api/v1/mcp` ч ажилласаар.

Хүнд хэрэгтэй зүйл: Nexus-ийн бүртгэл (e-ID эсвэл нууц үг), туслахдаа нэвтэрсэн байх, дээрх хаяг.
Ижил заавар mcp.nexus.gerege.net-ийн нүүрэнд бий.

**Claude** (claude.ai, Claude Desktop):

1. Settings → Connectors → **Add custom connector**.
2. Name `Gerege Nexus`, Remote MCP server URL `https://mcp.nexus.gerege.net/mcp` → **Add**.
3. Жагсаалтад **Connect** дарна — Nexus-ийн нэвтрэх хуудас нээгдэнэ; нэвтэрч **Зөвшөөрөх**.
4. Чатад «+» (Search and tools) цэснээс Gerege Nexus асаалттай эсэхийг шалгана.
5. «Энэ төлөвлөгөөг Nexus руу явуул» гэж бичнэ; анх удаа Claude хэрэгслийг ажиллуулах зөвшөөрөл асууна.

**ChatGPT** (Plus, Pro, Business; chatgpt.com вэб дээр):

1. Settings-ийн хайлтад `developer` гэж бичээд **Developer mode**-ийг асаана. Цэс нь хувилбараас
   хамаарч «Apps», «Connectors» эсвэл «Integrations → Plugins».
2. Тэр хэсэгт **Create** (эсвэл «Create app», «Add»): Name `Gerege Nexus`, MCP Server URL
   `https://mcp.nexus.gerege.net/mcp`, Authentication **OAuth**, итгэлийн нүдийг чагтлаад Create.
3. Nexus-ийн нэвтрэх хуудас нээгдэнэ — нэвтэрч **Зөвшөөрөх**.
4. Чатад «+» → Developer mode → Gerege Nexus; «Үүнийг Nexus руу явуул»; бичих үйлдлийг **Confirm**.

**Gemini CLI** (Gemini вэб апп өөрийн connector нэмэхийг одоогоор дэмждэггүй):

1. `gemini mcp add --transport http nexus https://mcp.nexus.gerege.net/mcp`
2. Gemini дотор `/mcp auth nexus` — хөтөч дээр нэвтэрч **Зөвшөөрөх**.
3. `/mcp` нь nexus-ийг «Ready» гэж харуулна; «Энэ дүгнэлтийг Nexus руу явуул».

**Claude Code:** `claude mcp add --transport http nexus https://mcp.nexus.gerege.net/mcp`, дараа нь
`/mcp` → nexus → Authenticate.

**Ашиглах.** «Nexus» гэдэг үгийг дурдвал туслах `send_to_nexus`-ийг сонгоно. Ирсэн зүйл хонхонд
(«Claude-аас ирсэн» гэх мэт) ба Миний гэр → «AI-аас ирсэн»-д гарна; нээхэд уншсан болно, хуулж
устгаж болно. Агуулгын эхний гарчиг нь хуудасны гарчигтай давхцвал харуулахгүй. Нэг удаад гарчиг 200,
агуулга 200 000 тэмдэгт, зөвхөн бичвэр (markdown). Салгах: туслахынхаа Connectors/Apps хэсгээс
Gerege Nexus-ийг устгана.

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

**Нэр суулгацынх.** Дээрх заавар анхдагч брэндээр бичигдсэн. Өөр нэртэй distribution дээр хуудас
(`/assistants`) ба сервер хоёулаа тэр нэрээр ярина: холбогчийн нэр, `serverInfo.title`,
`resource_name` нь `BRAND_NAME`; хүний чатад хэлэх үг, хэрэгслийн `title` ба `description` дахь нэр
нь анхдагч брэндэд «Nexus», бусад суулгацад өөрийнх нь нэр (хуудсанд `BRAND_SHORT_NAME`, API-д
`BRAND_NAME`; `spokenName`, `config.BrandShortName`). Туслах хэрэгслийг тайлбараар нь сонгодог тул
хуудсанд «Vending.mn руу явуул» гэж заасан бол тайлбар нь ч Vending.mn гэж хэлэх ёстой.
Хэрэгслийн нэр `send_to_nexus`, scope `nexus.send`, `serverInfo.name` (`gerege-nexus`) брэнд бүрд
хэвээр: аль хэдийн холбосон connector тэр нэрээр дууддаг.

## Хадгалалт

`registry.person_received` (migration 00179): хүнийх, `user_id`-аар RLS-тэй, бүртгэл устахад
хамт устна. `source` нь илгээсэн туслахын бүртгэсэн нэр. Хүн хуудаснаас уншиж, хуулж, устгана
(`GET/DELETE /api/v1/me/received/{id}`); нээхэд уншсан болно.

## Аюулгүй байдал

- **Бүртгэл нээлттэй, гэхдээ явцуу.** `/oauth2/register` нь зөвхөн туслахуудын өөрсдийн
  callback-ийг (`claude.ai`, `claude.com`, `chatgpt.com`, `chat.openai.com`, Gemini-ийн
  `oauth-redirect.googleusercontent.com` ба түүний `-sandbox` хувилбар, https) эсвэл
  loopback-ийг (`localhost`, `127.0.0.1`, `::1`, CLI-д) хүлээж авна. Код өөр газар очихгүй.
  Хязгаар нь өөрийн budget: хаяг тутамд минутад 10 бүртгэл (`/oauth2/token`-ийнхоос тусдаа).
- **Эрх тогтмол.** Ийм client (`mcp_` угтвартай) юу ч хүссэн `openid profile offline_access
  nexus.send` л авна: байгууллагын өгөгдөлд хүрэхгүй.
- **Token.** `nexus.send`-гүй, хугацаа дууссан, цуцлагдсан эсвэл идэвхгүй бүртгэлийн token
  401 авна. Client нь үүсгэн байгуулагч байгууллагынх болж бүртгэгдэнэ.
- **Унтраалга.** Оператор бүртгэлийг хааж болно: консолын `ai.assistant_registration`
  (эсвэл `AI_ASSISTANT_REGISTRATION=false`; анхдагч нь асаалттай). Хаалттай үед
  `POST /oauth2/register` нь `403 {"error":"access_denied"}` буцааж, нээлтийн баримт
  (`/.well-known/openid-configuration`) `registration_endpoint`-ийг зарлахгүй. Өмнө бүртгүүлсэн
  туслахууд ажилласаар; шинэ туслах холбогдохгүй.
- **Хэрэглэгдээгүй бүртгэл арилна.** OAuth-ийн janitor (15 минут тутам) 30 хоногоос
  (`ConnectorUnusedRetention`) хуучин, нэг ч удаа хэрэглэгдээгүй `mcp_` client-ийг устгана.
  «Хэрэглэгдээгүй» гэдэг нь бүгд зэрэг үнэн байх: `last_used_at` хоосон (token солилцоогүй), түүний
  нэр дээр token, зөвшөөрөл (consent), authorization code нэг ч байхгүй. Хүн зөвшөөрсөн бүртгэл
  холболтоо дуусгаагүй ч үлдэнэ. Устсан туслах дахин холбогдохдоо өөрөө дахин бүртгүүлнэ.
- **Зөвшөөрлийн дэлгэц.** `GET /api/v1/oauth2/consent`-ийн хариу `dynamically_registered`
  (boolean) талбартай: `true` бол client өөрөө бүртгүүлсэн — нэрийг нь энэ суулгацад хэн ч
  шалгаагүй.

Код: `backend/internal/workspace/ssoprovider/connector.go`, `connector_sweep.go`,
`backend/internal/workspace/person/received.go`, `frontends/classic/src/features/received/`.
