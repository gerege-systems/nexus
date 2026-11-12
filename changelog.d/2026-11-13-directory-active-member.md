### Added — SDK: гишүүнчлэлийн идэвхтэй төлөв ба таазгүй «идэвхтэй гишүүн мөн үү» шалгалт (2026-11-13)

- **Юу:** `nexus.DirectoryMembership.Active` — `Directory.Membership` идэвхгүй болгосон гишүүнчлэлийг ч
  буцаадаг байсан ч төлвийг нь хэлдэггүй байв. Шинэ чадвар `nexus.MemberCheck`
  (`IsActiveMember(ctx, workspaceID, userID string) (bool, error)`), авах нь `nexus.Members()`:
  `(tenant_id, user_id)` unique индекс дээр нэг `EXISTS` асуулга, `DirectoryPeopleLimit` (2000) таазгүй.
  Гишүүнчлэлгүй, идэвхгүй, uuid биш id, session-ийн бус байгууллага — бүгд `false`, алдаагүй.
- **Яагаад:** distribution 2000-аас цааших гишүүнийг `People`-ээс олж чадахгүй, `Membership`-ээр
  идэвхгүйг ялгаж чадахгүй байв.
- **Нэмэлт (эвдэхгүй):** `Directory` интерфейст арга нэмээгүй — тусдаа capability, тиймээс `Directory`-г
  хэрэгжүүлсэн distribution компиляцлагдсаар. `DirectoryMembership`-д талбар нэмсэн (struct).
  `api.txt` / `api_changes.txt` шинэчилсэн.
- **Хаана:** `backend/pkg/nexus/directory.go`, `backend/internal/workspace/directory/directory.go`
  (`NewMemberCheck`), `backend/internal/server/app/capabilities.go` (Provide),
  `docs/MODULES.md` («Идэвхтэй гишүүн эсэх: `nexus.Members()`»).
- **Distribution:** `members, _ := nexus.Members(); ok, err := members.IsActiveMember(ctx, ws, userID)`;
  `Membership`-ээр үйлдлийн өмнө шалгадаг бол `Active`-ийг нэмж шалга. Тестэд
  `nexustest.Provide[nexus.MemberCheck](t, fake)`.
- **Хэрхэн шалгасан:** `directory_db_test.go` `TestIsActiveMemberAnswersPastTheCapAndSeesDeactivation` —
  tenant role-оор (`gerege_nexus_tenant`): таазаас цааших гишүүн `true`, өөр байгууллагын гишүүн `false`,
  идэвхгүй болгосны дараа `false` ба `Membership.Active == false`; `capabilities_test.go` Provide-ийг шалгана.
  Зөвхөн CI дээр — локалд тест ажиллуулаагүй. Баримт өөрчлөгдсөн тул `pack.json` хуучирсан (CI-ийн
  «Knowledge pack» artifact-аар дахин үүсгэнэ).
