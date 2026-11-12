### Security — e-ID гарын үсгийн ёслол зөвхөн эхлүүлсэн гишүүндээ хариулна (2026-11-12)

- **Юу:** ёслолыг id-аар нь хүрдэг гурван зам — `GET /esign/sign/{id}` (poll),
  `GET /esign/sign/{id}/download`, `POST /esign/sign/{id}/cancel` — одоо зөвхөн тэр ёслолыг эхлүүлсэн
  гишүүнд (`esign_sign_sessions.signer_user_id`) хариулна. Нэг байгууллагын өөр гишүүн, админ, өөр
  байгууллагын хүн гурвуулаа байхгүй id-тай яг ижил `404 NOT_FOUND` авна; бусдын cancel юу ч бичихгүй.
- **Яагаад:** эдгээр зам зөвхөн байгууллагаар шүүдэг байсан тул `signing.sign` эрхтэй өөр гишүүн
  session id-г мэдвэл бусдын ёслолыг үргэлжлүүлэх (poll нь ёслолыг урагшлуулдаг), цуцлах, гарын
  үсэгтэй PDF-ийг татах боломжтой байв.
- **Хэвээр үлдсэн зүйл:** stamp-ийн төлөвийн машин, housekeeping-ийн sweep, багцын тулгалт
  (`settleRunningItems`) `getSession`-ийг урьдын адил хэрэглэнэ — тэд нэг дуудагчийнх биш.
  `completeSigned`, `claimStampAttempt` өөрчлөгдөөгүй. Өөр гишүүний утсан дээр гарын үсэг зуруулах
  (signer ≠ эхлүүлэгч) урсгал хэвээр: poll хийдэг нь эхлүүлэгчийн браузер. Дууссан гарын үсгийг
  байгууллага «Баримтын сан» (`/esign/signed`, `signing.read`) ба логоор урьдын адил харна.
- **Хэрэглэгч анзаарах зүйл:** өөр гишүүний эхлүүлсэн ёслолын холбоосыг (session id) нээсэн гишүүн
  «олдсонгүй» хариу авна. `signer_user_id`-гүй хуучин мөр (байвал) эдгээр гурван замаар хэнд ч
  хариулахгүй; дууссан бол Баримтын сангаас татна.
- **Хаана:** [`store_sessions.go`](../backend/internal/workspace/signing/store_sessions.go)
  (шинэ `startedSession`; `sessionSignedPDF` хэрэглэгчийн id авна),
  [`handlers_sessions.go`](../backend/internal/workspace/signing/handlers_sessions.go),
  [`docs/SIGNING.md`](../docs/SIGNING.md) (нэг догол мөр). Migration байхгүй: багана байсан.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр шинэ
  [`session_owner_db_test.go`](../backend/internal/workspace/signing/session_owner_db_test.go):
  handler-ийн түвшинд эхлүүлэгч уншина / татна / цуцална, хамтран ажиллагч, админ, өөр байгууллагын
  гишүүн дөрвөн хүсэлт бүрд үл мэдэгдэх id-тай ижил 404 авч ёслол `pending` хэвээр; store-ийн түвшинд
  tenant role-оор (guarded pool, RLS идэвхтэй) ижил дүрэм, өөр байгууллага энэ байгууллагыг нэрлэсэн ч
  policy-оор харагдахгүй.
- **Үлдсэн:** `docs/SIGNING.md` өөрчлөгдсөн тул мэдлэгийн багц (`pack.json`) хуучирсан — CI-ийн
  «Knowledge pack» artifact-аас шинэчилнэ.
