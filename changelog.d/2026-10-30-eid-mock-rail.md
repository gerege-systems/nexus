### Fixed — eID mock rail: CA руу юу ч явахгүй (2026-10-30)

- **Юу:** `EID_MOCK_MODE` горимд `/me/representations` 502 өгдөг байв: байгууллагын төлөөллийг `eidmongolia`
  үйлчилгээ өөрийн client-ээр уншдаг, тэр нь зөвхөн `EID_SIGN_MOCK_MODE`-ийг хардаг тул жинхэнэ CA руу RP нууцгүй
  явж 401 авдаг байв. Өмнөх засвар зөвхөн `identity/eid`-ийн client-ийг mock болгосон, тэр нь ч жинхэнэ client-ийг
  embed хийж хоёрхон method-ийг дарж бичсэн тул бусад нь CA руу явах боломжтой байв.
- **Шийдэл:** нэг `rp.Mock` (`backend/internal/platform/eid/rp/mock.go`) — `rp.Client`-ийн method бүрийг
  хэрэгжүүлнэ, юу ч embed хийхгүй (шинэ method нэмбэл compile хийгдэхгүй). eID client бүтээдэг хоёр үйлчилгээ
  хоёулаа mock горимд түүнийг авна. `EID_MOCK_MODE` гарын үсгийн mock-ийг ч асаана. `make dev-backend`
  `EID_MOCK_MODE=true`-тэй ажиллана (docker-compose-тэй адил).
- **Демо байгууллага:** mock иргэний төлөөлөл «Демо ХХК» (регистр `1234567`) — локалд байгууллага нээж турших.
- **Шалгасан:** `TestTheMockRailNeverReachesTheCA`, `TestEIDMockModeKeepsRepresentationsOffTheCA` — CA-г
  орлох сервер ямар нэг хүсэлт ирвэл тестийг унагана; хуучин кодон дээр
  `GET /organization/representations/...` гэж унасан.
