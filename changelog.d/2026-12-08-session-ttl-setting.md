### Added — session-ий бүтэн хугацаа тохиргоо болов (2026-12-08)

- **Өмнө:** ажлын урсгалын session-ий бүтэн хугацаа кодонд 12 цаг (`auth.DefaultSessionTTL`) гэж
  тогтсон байв; хүн 12 цаг тутам дахин нэвтэрдэг байв. Идэвхгүй хугацаа л тохиргоо (`session.idle_timeout`) байв.
- **Одоо:** `session.ttl` тохиргоо (`KindDuration`, анхдагч `12h`, env `SESSION_TTL`). `SessionStore.Create`
  нэвтрэлт бүрд консол → орчны хувьсагч → анхдагч дарааллаар уншиж, шинэ session-ий `expires_at`
  болгоно; cookie-ийн `Expires` түүнийг дагана. Утга 1 цагаас 90 хоног (`2160h`) хооронд: консол
  хязгаараас гарсан утгыг хүлээн авахгүй, санд эсвэл орчны хувьсагчид тийм утга байвал анхдагч
  үйлчилнэ. Settings-ийн `Spec`-д duration-ийн хязгаар (`MinDuration`, `MaxDuration`) нэмэгдсэн.
  Байгаа session анхны хугацаагаараа дуусна; операторын консолын session (8 цаг) өөрчлөгдөөгүй.
- **Яагаад:** нийгмийн апп болох distribution (gerege.mn) хүнийг хэдэн долоо хоног нэвтэрсэн
  байлгах шаардлагатай.
- **Хаана:** `backend/internal/platform/settings/keys.go`, `registry.go`,
  `backend/internal/workspace/auth/session.go`, `device_grant.go` (тайлбар), консолын шошго
  (`frontends/*/src/shared/i18n/addons/cp.ts`), `.env.example`,
  [Таних тэмдэг — Session](../docs/IDENTITY.md#session), `docs/DIAGRAMS.md`, мэдлэгийн багц.
- **Шалгасан:** `session_ttl_test.go` (тохируулсан хугацаа шинэ session-д, байгаа session хөдлөхгүй,
  хязгаараас гарсан утга анхдагч болно), `settings_test.go` (анхдагч 12h, хязгаар); `go vet`, `gofmt`.
- **Анхааруулга:** идэвхгүй хугацаа (`session.idle_timeout`, анхдагч 90 минут) тусдаа хэвээр
  үйлчилдэг — хэдэн долоо хоног нэвтэрсэн байлгахын тулд түүнийг ч уртасгах эсвэл `0` болгоно.
