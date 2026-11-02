### Added — Claude, ChatGPT, Gemini-ээс «Nexus руу явуул» (2026-11-02)

- **Юу:** Nexus MCP сервертэй боллоо (`/api/v1/mcp`). Хүн туслахдаа энэ хаягийг connector болгон
  нэмж, Nexus-ээр нэг удаа нэвтэрнэ. Дараа нь чатад «Nexus руу явуул» гэхэд `send_to_nexus`
  хэрэгсэл гарчиг, агуулгыг хүний «AI-аас ирсэн» (`/account/received`) хэсэгт хадгалж, хонхонд
  мэдэгдэнэ. Хуудас дээр холбох хаяг ба Claude, ChatGPT, Gemini CLI-д нэмэх заавар байна.
- **OAuth:** `/oauth2/register` (RFC 7591) — зөвхөн туслахуудын callback эсвэл loopback, эрх нь
  тогтмол (`openid profile offline_access nexus.send`); шинэ scope `nexus.send`; discovery-д
  `registration_endpoint`; `/.well-known/oauth-authorization-server` Next-ээр.
- **Хаана:** `backend/internal/workspace/ssoprovider/connector.go`,
  `backend/internal/workspace/person/received.go`, migration `00179_what_a_person_sends_themselves`,
  `frontend/src/features/received/`, цэсэнд «AI-аас ирсэн»; баримт
  [docs/systems/AI_CONNECTORS.md](../docs/systems/AI_CONNECTORS.md).
- **Шалгасан:** MCP-ийн DB тест (401 ба metadata, initialize, tools/list, tools/call → мөр ба
  мэдэгдэл), хүн өөрийнхөө session-оор (workspace role) уншдаг ба өөр хүнийхийг уншихгүйг шалгах
  тест, бүртгэлийн дүрмийн тест, markdown-ийн XSS тест. Локал дээр бүтэн урсгал: бүртгэл →
  нэвтрэх → зөвшөөрлийн дэлгэц → token (+ refresh) → `send_to_nexus` → «AI-аас ирсэн» хуудас.
  Жинхэнэ Claude/ChatGPT-ээр холбож үзэх нь deploy-ийн дараа.
- **Өөрийн хост:** `MCP_HOST` (nexus.gerege.net дээр `mcp.nexus.gerege.net`) тохируулбал хаяг нь
  `https://<MCP_HOST>/mcp`; proxy тэр хостыг бүхэлд нь API руу явуулна.
- Агуулга markdown-аар зурагдана; түүхий HTML текст болж, холбоос нь зөвхөн http(s)/mailto.
