### Fixed — хүн ба байгууллагын дэлгэц холилдохгүй болсон (2026-11-21)

- **Юу:** хүний порталын толгой `/board/*`, хажуугийн цэс `/me/*` гэсэн хоёр өөр дэлгэцийн багц руу хөтөлдөг байсан
  (Үйлчилгээ, Тохиргоо, мэдэгдэл, тайлан тус бүр хоёр). Одоо нэг: бүгд `/me/…`, хуучин `/board/*` хаяг чиглэнэ.
  Тохиргооны хажуугийн цэс «Миний тохиргоо» бүлэг; «Баталгаажуулалт», «Апп болгож суулгах» `/me/settings/verify`,
  `/me/settings/install` болсон. Байгууллагын «Харилцагчид», «Үйлчилгээ» `/org/<id>/messages`, `/org/<id>/services`.
- **Яагаад:** байгууллагын цэснээс хүний хаяг руу, хүний толгойноос хуучин самбар руу орж, нэг зүйл хоёр дэлгэцтэй байв.
- **Хаана:** `backend/internal/workspace/menu/menu.go`; `frontends/classic/src/portals/me/board/`,
  `src/shell/permissions.tsx` (`MovesToOrganisation`), `src/shared/org-path.ts`, `src/shell/switch-landing.ts`,
  `next.config.ts`; [PORTALS.md](../docs/PORTALS.md).
- **Шалгасан:** demo бүртгэлээр хоёр порталын бүх дэлгэцийг локалд дэлгэцийн зургаар; vitest, e2e, `go test` (menu).
