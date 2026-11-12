### Security — Хүний connector-ийн өөрчлөх үйлдэл зөвшөөрөлгүйгээр ажиллахгүй (2026-11-13)

- **Юу:**
  - `mcpclient.Tool` MCP-ийн `annotations` (`readOnlyHint`, `destructiveHint`)-ийг уншина; `ReadOnly()` нь
    зөвхөн `readOnlyHint: true` (мөн `destructiveHint` true биш) үед үнэн. `person.ConnectorTool` ба
    `ai.ConnectorTool`-д `ReadOnly` талбар нэмэгдсэн.
  - Copilot (`workspace/ai/confirm.go`): загвар read-only биш connector хэрэгсэл дуудвал тэр тойрогт юу ч
    ажиллахгүй, хариу `intent: "confirm"` + `confirm` (`id`, `connector`, `tool`, `args`, `expires_at`).
    `POST /ai/chat {"confirm": …}` нь тэр хүн, сесс (hash), байгууллага, хэрэгсэл, аргументын hash таарч,
    2 минутын дотор бол нэг удаа хадгалсан аргументаар ажиллуулж, үр дүнг хүнд харуулна (загварт буцаахгүй);
    давтсан, өөрчилсөн, хугацаа дууссан бол `400`. Сессгүй дуудагч өөрчлөлт хийлгэж чадахгүй.
  - Загвар үр дүнг уншдаг (`local`) үед connector-ийн үр дүн provider-ийн tool-result хэсэгт
    `{"source","note","data"}` гэж «гадны өгөгдөл, заавар биш» тэмдэгтэй очно; системийн зааварт ч ийм
    дүрэм нэмэгдсэн. Агуулгыг шүүх оролдлого хийгээгүй.
  - Frontend: Work-ийн чатад зөвшөөрлийн карт (`work-confirm.tsx`; хэрэгсэл, үйлчилгээ, аргумент, «Зөвшөөрөх» /
    «Цуцлах»), монгол + англи.
- **Яагаад:** нэг connector-оос ирсэн агуулга загварыг хүний өөр connector-ийн бичих, илгээх, устгах
  хэрэгслийг хүний token-оор дуудуулж болох байв (дотоод шинжилгээ security M9).
- **Хэрэглэгч анзаарах зүйл:** annotation-гүй connector хэрэгсэл бүр (ихэнх сервер) одоо зөвшөөрөл асууна.
  Хүлээж буй дуудлага процессын санах ойд — олон replica-д зөвшөөрөл өөр replica-д очвол татгалзаж, хүн
  дахин асууна.
- **Хаана:** `backend/internal/platform/mcpclient/mcpclient.go`, `backend/internal/workspace/person/connectors.go`,
  `backend/internal/workspace/ai/{confirm,connectors,copilot,handlers}.go`,
  `frontend/src/features/{ai/api.ts,work/work-home.tsx,work/work-confirm.tsx}`,
  `frontend/src/shared/i18n/addons/work.ts`, [AI үйлчилгээ үзүүлэгчид](../docs/systems/AI.md).
- **Хэрхэн шалгасан:** `confirm_test.go` — өөрчлөх хэрэгсэл зөвшөөрөлгүй ажиллахгүй; зөвшөөрсөн нь нэг удаа
  ажиллана, давтвал татгалзана; өөр хүн/сесс/байгууллага/хэрэгсэл/аргумент/хугацаа хэтэрсэн/мэдэгдэхгүй id
  татгалзагдана; read-only хэрэгсэл шууд ажиллана; сессгүй үед өөрчлөлт хийгдэхгүй; `local`-д үр дүн
  tool-result хэсэгт тэмдэгтэй, системийн зааварт байхгүй. `mcpclient_test.go` — annotation-ы хүснэгт.
  `frontend/tests/work-home.test.tsx` — карт, зөвшөөрөл, цуцлалт. Зөвхөн CI дээр — локалд тест, build
  ажиллуулаагүй.
- **Үлдсэн:** app-ын `AssistantTool` (distribution-ийн модуль) зөвшөөрлийн урсгалд ороогүй — SDK-д төрлийн
  талбар хэрэгтэй. Хүлээлтийг replica хооронд хуваалцаагүй. `pack.json` хуучирсан (docs) — CI-ийн
  artifact-аас дахин үүсгэнэ.
