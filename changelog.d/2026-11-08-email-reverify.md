### Changed — Одоо байгаа хаягаа баталгаажуулах боломж (2026-11-08)

- **Юу:** `POST /profile/email/start` дансны одоо байгаа хаягийг үргэлж `email_unchanged`-аар татгалздаг байсан тул
  баталгаажаагүй хаягаа батлах арга байгаагүй. Одоо баталгаажаагүй бол тэр хаяг руу ч код илгээнэ (батлахад
  хаяг өөрчлөгдөхгүй, `VERIFIED` болно); баталгаажсан бол өмнөх шигээ `email_unchanged`.
- **Хаана:** `backend/internal/workspace/profile/email.go`.
- **Шалгасан:** `TestTheAddressHeldIsVerifiedByItsCodeThenRefused`; profile-ийн и-мэйлийн тестүүд бүгд (11) DB-тэй.
