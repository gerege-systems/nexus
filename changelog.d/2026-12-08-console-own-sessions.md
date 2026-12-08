### Added — оператор өөрийн session-уудаа харж, дуусгана (2026-12-08)

- **Өмнө:** `operator.operator_sessions` хүснэгт байсан ч консол (`/api/platform/v1`) нэвтэрсэн
  операторт өөрийн нээлттэй session-уудыг харуулах, нэгийг нь эсвэл бусдыг нь дуусгах endpoint-гүй
  байв; бусад төхөөрөмжийн session зөвхөн нууц үг солиход л дуусдаг байсан.
- **Одоо:**
  - `GET /me/sessions` — өөрийн нээлттэй (цуцлагдаагүй, хугацаа/idle дуусаагүй) session-ууд:
    `id`, `user_agent`, `ip_address`, `created_at`, `last_seen_at`, `expires_at`, `stepped_up`,
    `current`. `token_hash` хэзээ ч буцахгүй.
  - `POST /me/sessions/{id}/revoke` — өөрийн нэг session-ийг дуусгана; өөр операторын эсвэл
    байхгүй id → 404, одоогийн session → 400 (гарахдаа `DELETE /session`).
  - `POST /me/sessions/revoke-others` — одоогийнхоос бусад өөрийн нээлттэй session-ийг дуусгаж,
    тоог (`revoked`) буцаана.
  - Хоёр бичих үйлдэл операторын audit-д (`operator.sessions.revoke`,
    `operator.sessions.revoke_others`) тэр транзакцид бичигдэнэ. Step-up, нууц үг асуухгүй:
    өөрийн session дуусгах нь хандалтыг зөвхөн нарийсгана (шалтгаан `operators/sessions.go`-д).
    Superadmin-ий бусдыг удирдах, TOTP/enrolment/role-ийн дүрэм өөрчлөгдөөгүй.
- **Яагаад:** оператор алдсан/мартсан төхөөрөмжийн session-ийг нууц үг солихгүйгээр дуусгах.
- **Хаана:** `backend/internal/console/operators/sessions.go`, `routes.go`,
  `backend/internal/server/testdata/routes.txt`, [docs/systems/CONSOLE.md](../docs/systems/CONSOLE.md).
  Миграц хэрэггүй — `gerege_nexus_operator` role-д `operator_sessions`-ийн SELECT/UPDATE эрх байгаа.
- **Шалгасан:** CI — `operators/sessions_db_test.go` (өөрийн ба бусдын session, revoke-others
  одоогийнхыг үлдээх, цуцлагдсан session `Resolve`-оор нэвтрэхгүй).
