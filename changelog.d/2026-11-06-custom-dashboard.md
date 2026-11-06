### Changed — «Focus» самбар «Custom» болов (2026-11-06)

- **Юу:** `/board` дээрх самбарын нэр **Custom** — distribution бүр өөрийнхөөрөө сольж зурдаг самбар. Бүртгэлийн цэс «Самбар: Classic | Custom»; консолын `platform.dashboard` = `classic` | `custom`. 1.122-ийн `focus` ижил уншигдана (консол, env, хөтөчид хадгалсан сонголт), тиймээс `PLATFORM_DASHBOARD=focus` тохируулсан distribution эвдрэхгүй.
- **Яагаад:** нэр нь distribution өөрийнхөөрөө зурдаг самбар гэдгийг хэлдэггүй байв.
- **Хаана:** `frontend/src/shared/dashboard-choice.ts`, `shell/user-menu.tsx`, `shell/layout.tsx`, `backend/internal/platform/settings/keys.go`, `workspace/auth/me.go`; [Distribution](../docs/DISTRIBUTION.md)-ий эхэнд Custom самбарыг өөрийнхөөрөө зурах санамж ба «Custom самбар» хэсэг; [Экосистем](../docs/systems/ECOSYSTEM.md).
- **Шалгасан:** frontend 541/541, backend settings/auth/knowledge; локал хөтөч дээр цэс.
