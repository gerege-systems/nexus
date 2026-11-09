### Fixed — Passkey нь нэр, нууц үгийн нэвтрэлтийг дагана (2026-11-09)

- **Юу:** `auth.username_login` унтраалттай бол `auth.passkey_login` асаалттай байсан ч passkey унтарна: нэвтрэх
  картанд товч гарахгүй, `/auth/passkey/*` ба шинэ passkey бүртгэх `/profile/passkeys/begin`, `/profile/passkeys`
  403 `sign_in_method_disabled` буцаана. Профайлын Passkey карт, утасны тохиргооны мөр, нүүрний «Passkey нэмэх»
  санал ба хамгаалалтын мөр нуугдана. Бүртгэсэн passkey-үүд устахгүй.
- **Яагаад:** Нэр, нууц үгийн нэвтрэлтгүй суулгац дээр passkey тусдаа нэвтрэх зам болж үлдэж байв.
- **Хаана:** `../backend/internal/workspace/auth/signin_methods.go`, `../backend/internal/workspace/identity/routes.go`,
  `../backend/internal/platform/settings/keys.go`, `frontend/src/features/profile/passkeys-section.tsx`,
  `settings-phone.tsx`, `frontend/src/features/home/home-board.tsx`.
- **Шалгасан:** `TestPasskeyFollowsUsername` (шинэ), auth/identity тест, `tsc`, vitest, prettier.
