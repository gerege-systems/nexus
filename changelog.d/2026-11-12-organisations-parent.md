### Added — Дээд ба харьяа байгууллагын холбоос хоёр талтай болж, апп-д `nexus.OrgGroup()`-оор гарна (2026-11-12)

- **Юу:** байгууллагын профайлын «Дээд байгууллага» (`workspace.tenant_profiles.parent_tenant_id`) нь одоо
  **мэдүүлэг**: дээд байгууллагын админ баталсны дараа л холбоос болно.
  - Харьяа байгууллагын админ дээд байгууллагаа нэрлэнэ, солино, буцаана (урьдын адил `PUT /tenant/profile`).
  - Дээд байгууллагын админ «Байгууллагын тохиргоо» › «Мэдээлэл ба хуваалцалт» › **«Харьяа байгууллага»**
    жагсаалтаас хүлээгдэж буй мэдүүлгийг **батална** / **татгалзана**, баталгаажсаныг **хасна**
    (`GET /tenant/children`, `POST /tenant/children/{id}/confirm`, `DELETE /tenant/children/{id}`).
  - SDK: `nexus.OrganisationGroup` (`Parent`, `Children`), `nexus.GroupOrganisation`, `nexus.OrgGroup()`,
    `nexus.OrganisationChildrenLimit` — апп өөрийн идэвхтэй байгууллагын дээд байгууллага (id, нэр) ба шууд
    харьяа байгууллагуудыг (id, нэр, төрөл) уншина; зөвхөн баталгаажсан, түдгэлзээгүй, устгахаар
    товлогдоогүйг. `Organisations` interface өөрчлөгдөөгүй (тусдаа чадвар).
- **Зан үйл өөрчлөгдсөн:** энэ хувилбараас өмнө тавьсан холбоос бүр **баталгаажаагүй (хүлээгдэж буй)**
  эхэлнэ — backfill байхгүй. Дээд байгууллагын админ «Харьяа байгууллага» жагсаалтаас батлах хүртэл
  харьяа байгууллагын профайл, нүүр хуудсанд «Хүлээгдэж буй» гэж гарна, `nexus.OrgGroup()` тэр холбоосыг
  буцаахгүй. Дээд байгууллагаа солих, арилгахад баталгаа арилна. Мэдүүлэг тавихад session-ий `is_admin`-аас
  гадна өгөгдлийн сан дахь `admin` үүргийг шалгана (өмнө нь зөвхөн session). Оператор хүний өмнөөс
  ажиллаж байхдаа (impersonation) мэдүүлэг тавих, батлах, хасах боломжгүй болсон (403). Интерфэйсийн
  «Толгой байгууллага» гэсэн үг «Дээд байгууллага» болсон.
- **Эрх мэдлийн дүрэм (тестээр баталсан):** байгууллагын админ зөвхөн (1) өөрийн байгууллага, (2) түүний
  **шууд** харьяа байгууллагын холбоосыг удирдана — дээд байгууллагаа, зэрэгцээ харьяа байгууллагыг,
  харьяагийн харьяаг, хамааралгүй байгууллагыг хэзээ ч биш (403, байгаа эсэхийг хэлэхгүй нэг хариу).
  `Children` зөвхөн шууд харьяа байгууллагыг, тухайн байгууллагын идэвхтэй гишүүнд; `Parent` зөвхөн
  дуудагчийн идэвхтэй байгууллагад. Холбоос нь эрх биш: дээд байгууллагын админд харьяа байгууллагын дотор
  гишүүнчлэл, үүрэг, эрх, өгөгдлийн хандалт **өгөөгүй** — санаатайгаар; тэр нь тусдаа шийдвэр.
- **Яагаад:** distribution-ууд группийг дээд tenant ба харьяа tenant-уудаар загварчилдаг ч апп холбоосыг уншиж
  чаддаггүй байв (`tenant_isolation`: дээд байгууллагаас хоосон, харьяа байгууллагаас бусдын мөр), мөн
  холбоос нэг талтай байсан — харьяа байгууллагын админ тавихад дээд байгууллага хэзээ ч зөвшөөрдөггүй,
  өөрийгөө аль ч гишүүнчлэлтэй байгууллагынхаа харьяа гэж зарлаж болдог байв.
- **Хаана:** migration `00208_parent_link_confirmation.sql` — `parent_confirmed_at`, `parent_confirmed_by`
  (NULL-тай, анхдагч утгагүй), FK-ийн хэсэгчилсэн индекс, `parent_link_confirmation_guard` trigger
  (мэдүүлэг солигдоход баталгааг арилгана — FK-ийн `ON DELETE SET NULL`-д ч; tenant болон operator role
  холбоосын гурван баганыг — `parent_tenant_id`, `parent_confirmed_at`, `parent_confirmed_by` — шууд
  бичихгүй, 42501), definer функцүүд `workspace.claim_parent_link` (өөрийгөө нэрлэх, тойргийг нэг хязгаартай
  рекурсив асуулгаар татгалзана), `confirm_parent_link`, `remove_child_link`, `child_links`,
  `administers_organisation`. `tenant_isolation` болон бусад policy өөрчлөгдөөгүй.
  `backend/internal/workspace/profile/{parent_link,organisation_group,organisation,routes}.go`,
  `backend/internal/server/app/capabilities.go`, `backend/pkg/nexus/organisations.go` (+ `testdata/api.txt`,
  `api_changes.txt`), route golden-ууд; `frontend/src/features/profile-detail/{child-links,parent-row,api,profile-detail}.tsx`,
  нүүр хуудас, i18n (`details.group.*`, `details.parent.pending`, audit үйлдлийн нэрс — mn, en);
  баримт: [App бичих](../docs/MODULES.md#дээд-ба-харьяа-байгууллага-nexusorggroup),
  [Мэдээлэл ба хуваалцалт](../docs/PROFILE_DETAILS.md#дээд-ба-харьяа-байгууллага).
- **Сесстэй холбогдсон функцүүд:** дөрвөн функц tenant role-оос (dbguard) дуудагдахад аргумент дахь хүн
  `app.current_user`, үйлдэж буй байгууллага `app.current_tenant` (мэдүүлэгт харьяа, бусдад дээд
  байгууллага) байхыг шаардана, эс бөгөөс 42501 — `organisation_inbox`, `found_organisation`-ийн хэв маяг.
  Харьяа байгууллагын сесс дээд байгууллагын админы id-г өгөөд өөрийн мэдүүлгийг баталж чадахгүй.
  EXECUTE зөвхөн `gerege_nexus_tenant`-д (`gerege_nexus_api`-аас хассан — SDK-ийн `OrgGroup` өөрийн
  асуулгаар уншдаг). Хоёулангийнх нь админ болох нэг хүн мэдүүлж, баталж болно (хоёр сессээс).
- **Бүртгэл — хоёр талд:** үйлдсэн тал өөрийн мөрд хийсэн хүнтэй — `tenant.parent_claimed`,
  `tenant.parent_withdrawn`, `tenant.child_confirmed`, `tenant.child_declined`, `tenant.child_removed`;
  нөгөө тал хүнгүйгээр, үйлдсэн байгууллагын id-тай — дээд байгууллагад `tenant.child_claimed`,
  `tenant.child_withdrawn`, харьяа байгууллагад `tenant.parent_confirmed`, `tenant.parent_declined`,
  `tenant.parent_removed` (reporting-ийн `auditBothSides`-ийн адил `audit.Record`, нөгөө байгууллагад
  холбож). `claim_parent_link` өмнөх дээд байгууллагыг (`previous_parent`) буцаадаг болсон.
- **Хэрхэн шалгасан:** `backend/internal/workspace/profile/parent_link_db_test.go` — код production-д
  ажилладаг ролиор (`gerege_nexus_api` session, dbguard-аар `gerege_nexus_tenant` / platform path), мөр бүр
  өөрийн tenant-д: батлах / татгалзах / хасах; админ биш, өөр байгууллагын гишүүн, харьяа байгууллага өөрийн
  болон зэрэгцээ мэдүүлгийг, дээд байгууллагын дээд байгууллага — бүгд 403; дээд байгууллага солиход
  баталгаа арилах (FK устгалд ч); өөрийгөө нэрлэх, 2 ба 3 алхамтай тойрог; `Children` зөвхөн
  баталгаажсан+идэвхтэй шууд харьяа; `Parent` батлах хүртэл `false`; функц бүрийг `SET LOCAL ROLE
  gerege_nexus_tenant` + өөр байгууллага / хүнд холбосон GUC-аар шууд дуудахад 42501, зөв сессээс амжилттай
  (`TestTheLinkFunctionsBelieveTheSessionNotTheirArguments`); tenant role холбоосын баганыг шууд бичихэд
  trigger 42501; нөгөө талын audit мөрүүд. `frontend/tests/child-links.test.tsx`.
  Зөвхөн CI дээр гүйнэ — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** мэдүүлэг ирэхэд дээд байгууллагын админд мэдэгдэл (хонх) явуулдаггүй — жагсаалтаас өөрөө
  харна. `backend/internal/workspace/ai/knowledge/pack.json` хуучирсан (docs, route хүснэгт өөрчлөгдсөн) —
  CI-ийн artifact-аас дахин үүсгэнэ.
