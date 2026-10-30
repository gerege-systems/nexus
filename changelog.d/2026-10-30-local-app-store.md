### Changed — App Store: локал жагсаалт глобал каталогоос гараар бүрдэнэ (2026-10-30)

- **Юу:** байгууллагын App Store (`/store/apps`, хувийн `/me/apps`) ба консолын App Store (`/cp/apps`) глобал
  каталогийн (appstore.gerege.net) бүх аппыг биш, зөвхөн **локал** аппуудыг санал болгоно: оператор глобал каталогоос
  хайж нэмсэн апп, мөн энэ binary-д компайлдсан ба түгээлтийн default аппууд (мөргүйгээр локал). Локал биш аппыг
  суулгах, идэвхжүүлэх хүсэлт «апп олдсонгүй» (404) гэж татгалзана. `registry.tenant_app_access` (байгууллагын
  зөвшөөрсөн аппууд) дээр нь хэвээр үйлчилнэ.
- **Консол:** `/cp/apps` «Локал» ба «Глобал» табтай, хоёуланд нь «Бүгд / Консол / Байгууллага» шүүлтүүр. Локал:
  консолын аппууд суулгах/идэвхжүүлэх товчтойгоо, байгууллагын аппууд «Хасах»-тай. Глобал: хайлт, мөр бүрт «Нэмэх»
  эсвэл «Локалд байгаа». API: `GET /api/platform/v1/catalog/global?q=&kind=`, `GET /catalog/local`,
  `POST /catalog/local {app_id, reason}`, `DELETE /catalog/local/{id}` — бичих нь `settings.write` эрхтэй
  операторт, операторын аудитад `catalog.local_add` / `catalog.local_remove`.
- **Хасах:** апп зөвхөн дэлгүүрээс гарна — суусан байгууллага, өгөгдөл, цэс, автомат шинэчлэл нь хэвээр; суусан
  аппуудын дэлгэц дээр унтрааж, устгаж болно. Унтраасны дараа дахин идэвхжүүлэхийн тулд локалд буцааж нэмнэ.
- **Хаана:** migration `00173_local_app_store.sql` (`registry.local_apps`: `app_id`, `kind` = `console` |
  `organisation`, `added_by`, `added_at`); дүрэм `backend/internal/platform/catalog/local.go`,
  `backend/internal/workspace/appinstall/local.go`, `backend/internal/console/catalog/local.go`; UI
  `frontend/src/features/console/app-store.tsx`, `global-apps.tsx`.
- **Байгаа өгөгдлийн сан:** migration өнөөдөр хаана ч суусан аппуудыг (байгууллага, хувь хүн → `organisation`,
  консол → `console`) локал жагсаалтад оруулна — ашиглагдаж буй апп алга болохгүй. `registry.apps`-д мөргүй id
  (консолын цөмийн аппууд) алгасагдана.
- **Шалгасан:** seed-ийн DB тест, дэлгүүрийн шүүлт (нэмээгүй апп жагсаалтад гарахгүй, суухгүй; компайлдсан нь
  гарна), нэмэх/хасах handler (эрх, аудит), frontend-ийн табууд, шүүлтүүр, «Нэмэх»; backend `go test -p 1 ./...`
  шинэ сан дээр, frontend `vitest` бүгд давсан.
- **Локал хөгжүүлэлт:** `make dev-backend` глобал App Store-той холбогдоно (`APP_CATALOG_URL=https://appstore.gerege.net/api/v1/registry`,
  нийтийн түлхүүр нь `/.well-known/appstore-keys.json`-оос) — консолын «Глобал» табаас апп нэмж туршина.
- **Migration-ы дугаар:** main-д `00171_a_notification_may_only_ring` орсон тул энэ migration `00173` боллоо.
  Branch-ийг 00171 гэж хэрэгжүүлсэн локал DB-д goose 00171-ийг (мэдэгдэл) алгасна — тийм DB-г дахин үүсгэнэ.
