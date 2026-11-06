### Added — Device grant: session in the body (2026-11-07)

- **Юу:** `POST /api/v1/auth/device-grants/refresh` нь шинэ session-ийг cookie-оос гадна хариуны биед `session_token` болгож буцаана.
- **Яагаад:** өөр сайтад frame-лэгдсэн клиент (Word-ын вэб хувилбарын нэмэлт office.com дээр) SameSite=Lax cookie авч, илгээж чадахгүй; `Authorization: Bearer`-ээр явуулна (`TokenFromRequest` аль хэдийн уншдаг). Grant эзэмшигчид шинэ эрх нэмэгдэхгүй — grant нь урт настай нууц, session богино.
- **Хаана:** `backend/internal/workspace/auth/device_grant.go`; тест `device_grant_db_test.go`.
