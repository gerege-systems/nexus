### Security — Сесс өөрийн `registry.users` мөрийн зөвхөн текстэн зургаан баганыг засна (2026-11-12)

- **Юу:** `gerege_nexus_tenant`-аас `registry.users` дээрх хүснэгтийн түвшний INSERT/UPDATE/DELETE хасагдаж,
  оронд нь баганын UPDATE: `name`, `phone`, `locale`, `timezone` (тохиргоо), `username`, `email` (кодоор
  баталсан хаяг) — tenant role-оор ажилладаг кодын бичдэг багана яг эдгээр.
- **Бичигчид шилжсэн:** нууц үг солих (`profile/password.go` — `password_hash`, `password_set_at`,
  `failed_login_attempts`, `locked_until`) ба профайлаас e-ID холбоход Gerege дугаар бичих
  (`accounts/geid.go` — `ge_id`, зохиомол хаяг) одоо platform path-аар (`nexus.WithoutWorkspace`), утасны
  баталгаажуулалтын адил. Хандлерын шалгалт (одоогийн нууц үг, шинэ e-ID нэвтрэлт, баталгаажсан identity)
  өөрчлөгдөөгүй; мөр нь сессийн `claims.UserID`.
- **Яагаад:** `person_updates_self` policy сессэд өөрийн мөрийн бүх баганыг (`password_hash`, `is_admin`,
  `active`, `locked_until`, `ge_id`, `deletion_scheduled_at`…) бичих боломж өгч, `own_password`, түгжээ,
  `schedule_account_deletion`-ийг тойрдог байв. INSERT/DELETE-ийг tenant role-оор хийдэг код байхгүй
  (бүртгэл, устгалт — platform path, консол, sweep, definer функц).
- **Хаана:** migration `00209_tenant_role_privileges.sql` (3-р хэсэг).
- **Шалгасан:** `db/migrations/person_isolation_test.go` (өмнө нь «өөрийн нууц үгээ солих»-ыг tenant role-д
  зөвшөөрөгдсөн гэж бэхэлдэг байсныг шинэ дүрмээр: зургаан багана засагдана, бусад нь ба INSERT/DELETE 42501),
  `db/migrations/tenant_role_privileges_test.go` (баганын жагсаалт яг), `profile/own_row_roles_db_test.go`
  (api-ийн сесстэй pool дээр тохиргоо, username, нууц үг солих HTTP-ээр ажиллана; tenant role шууд
  `password_hash`, түгжээ, `is_admin`, `ge_id`, DELETE — 42501).
- **Үлдсэн:** `person_inserts_self`, `person_deletes_self` policy хэвээр (эрхгүй тул идэвхгүй; хасахгүй —
  rolling deploy).
