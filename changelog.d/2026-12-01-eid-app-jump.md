### Fixed — e-ID апп руу шууд, хөтөч бүрт зөв хаягаар (modern, 2026-12-01)

- **Юу:** утсан дээр «e-ID-ээр нэвтрэх», PDF-д гарын үсэг зурах даралт e-ID апп руу ганц замаар үсэрнэ —
  `openEidApp` / `eidAppHref` (`src/shared/eid-app.ts`), бие даасан widget-д `appHref` (`public/eid-login.js`).
  Safari ба Android CA-ийн https холбоосоор; iPhone-ийн Chrome, Firefox, Edge… аппын өөрийн
  `eidmongolia://approve?deviceLink=…` хаягаар — CA-ийн `/dl` хуудас ачаалагдаж «Allow / Don't allow» цонх гарахгүй.
  Нэвтрэх хуудасны «Апп нээх» холбоос ч мөн хаягаар.
- **Яагаад:** esign-platform-ийн дүрэм (docs/FRONTEND_MODERN.md): «eID апп руу шууд үсэрнэ. Тэгээд заавал хаанаас
  үсэрсэн тэндээ буцаж ирнэ.»
- **Шалгасан:** `tests/eid-app.test.ts` (Safari, iPhone Chrome, Android), `tests/no-app-jump.test.mjs` (өөр замаар
  үсрэх скрипт байхгүй). Жинхэнэ утсан дээр шалгаагүй.
