### Added — Утас, и-мэйлийн mock баталгаажуулалт: `CONTACT_MOCK_MODE` (2026-11-17)

- **Юу:** `CONTACT_MOCK_MODE=true` үед `/profile/phone/start` ба `/profile/email/start` SMS, захидал илгээхгүй;
  код хариундаа `mock_code` болж ирж, профайлын утас, и-мэйлийн мөр түүнийг кодын талбарт өөрөө бөглөнө.
  Баталгаажуулах (`/confirm`) өөрчлөгдөөгүй — кодыг ердийнхөөрөө шалгана. SMS gateway (`gerege.api_key`) эсвэл
  mailer тохируулаагүй ч ажиллана. Production-д `config.MockEnabled` флагийг үл тоож, ердийн замаар явна.
  `/profile/phone`-ийн `can_send`, `/profile/email`-ийн илгээх боломж ч mock үед нээлттэй.
  `make dev-backend`, `docker-compose.yml`, `.env.example`-д анхдагчаар асаалттай.
- **Mock e-ID:** регистр бүр өөрийн тогтвортой Гэрэгэ дугаартай (`mockGeID`): өмнө нь бүгд 400080 тул хоёр дахь
  регистр эхний данстай мөргөлдөж, нэвтрэх нь 500 буцааж байв. Анхдагч АА90010111 400080 хэвээр.
- **Яагаад:** Хөгжүүлэлт, туршилтын орчинд SMS, и-мэйл илгээх gateway байхгүй тул утас, и-мэйлийг баталгаажуулж
  туршиж болдоггүй байв.
- **Хаана:** `../backend/internal/workspace/profile/phone.go`, `../backend/internal/workspace/profile/email.go`,
  `../backend/internal/workspace/identity/eid/mock.go`, `frontend/src/shared/api/client.ts`, `frontend/src/features/profile/phone-row.tsx`, `email-row.tsx`.
- **Шалгасан:** `TestAPhoneCodeUnderContactMockModeComesBackInTheAnswer` (шинэ: mock код утсыг баталгаажуулна,
  production-д флаг үйлчлэхгүй), `TestMockGeIDPerRegister` (шинэ), profile багцын утас/и-мэйлийн DB тест, `tsc`, eslint, prettier.
- **Үлдсэн:** И-мэйлийн mock-д тусдаа тест алга (утасныхтай ижил замаар явна).
