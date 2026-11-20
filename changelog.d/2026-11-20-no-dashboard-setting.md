### Removed — платформ: `platform.dashboard` тохиргоо (2026-11-20)

- **Юу:** консолын «Самбар» (`platform.dashboard`) тохиргоо, `PLATFORM_DASHBOARD` орчны хувьсагч, `/auth/me`-ийн
  `dashboard` талбар устсан. Хүний дэлгэц самбарын хүрээнд, байгууллагынх shell-д — хүрээг session шийднэ.
- **Яагаад:** Classic / Easy сонголт нэг болсноос хойш (өмнөх алхам) frontend үүнийг уншихаа больсон байв.
  [Гурван портал](../docs/PORTALS.md)-ын 1b алхам.
- **Хаана:** `backend/internal/platform/settings/keys.go`, `internal/workspace/auth/me.go` (+ `testdata/me.json`),
  `frontends/classic/src/shell/access.ts`, `.env.example`, AI-ийн мэдлэгийн багц.
- **Distribution-д:** `PLATFORM_DASHBOARD`-ийг тохируулсан бол хасаж болно — уншигдахгүй. DB-д хадгалсан утга
  хор хөнөөлгүй үлдэнэ.
