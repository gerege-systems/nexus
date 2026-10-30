### Added — хөгжүүлэлтийн mock нэвтрэлт (2026-10-30)

- **Юу:** eID mock горимд (`EID_MOCK_MODE`) бөгөөд `ENVIRONMENT` нь production биш үед `/login` дээр «Dev: sign in as
  AA90010111» товч гарна — нэг товшилтоор mock иргэнээр нэвтэрнэ. API `/auth/sso/config`-д `mock_login` гэж хариулна.
- **Mock eID бичлэг:** mock горимд профайлын eID дэлгэцүүд (`/profile/eid/*`: товч мэдээлэл, гэрчилгээ, төхөөрөмж,
  үйл ажиллагаа, хүүхэд, төлөөлөл) жинхэнэ CA руу биш mock-оос хариулна — өмнө нь RP нууцгүй тул 502 өгдөг байв.
- **Яагаад:** локал хөгжүүлэлтэд QR, утас хүлээлгүй нэвтрэх, eID дэлгэцүүдийг харах.
- **Хаана:** `backend/internal/workspace/identity/sso.go`, `frontend/src/features/auth/mock-login.tsx`.
- **Шалгасан:** `TestSSOConfigOffersMockLoginOnlyOnADevelopmentMockRail` (production-д гарахгүй), `tests/mock-login.test.tsx`, локал браузерт.
