### Security — impersonation бүртгэл устгалыг цуцлахаа больсон (2026-12-09)

- **Өмнө:** `workspace.sessions`-д мөр нэмэгдэх бүрд `sign_in_keeps_the_account` trigger
  `registry.users.deletion_scheduled_at`-ийг цэвэрлэдэг байв — impersonation-ийн сесс
  (`impersonated_by` бөглөгдсөн, `/api/v1/auth/impersonation/redeem`) ч мөн адил. Оператор хүний
  бүртгэлийг консолоос нээхэд тэр хүний өөрийн устгалын хүсэлт (эсвэл консолоос товлосон устгал)
  чимээгүй цуцлагддаг байв.
- **Одоо:** trigger `WHEN (NEW.impersonated_by IS NULL)` нөхцөлтэй — зөвхөн хүн өөрөө нэвтрэхэд
  бүртгэл хадгалагдана. Бусад сесс үүсгэх зам (password, e-ID, Google/сошиал, SSO, embed, bind-eid,
  байгууллага солих) нь хүн өөрөө; device grant-ийн refresh нь устгал товлогдсон үед аль хэдийн
  татгалздаг (`grantLeaving`) тул өөрчлөгдөөгүй.
- **Яагаад:** операторын харах үйлдэл тухайн хүний шийдвэрийг дарж болохгүй.
- **Хаана:** `backend/db/migrations/00241_impersonation_keeps_deletion.sql`,
  `backend/internal/workspace/auth/impersonation_db_test.go`
  (`TestAnImpersonationDoesNotCancelAScheduledDeletion`).

Шалгасан: статик уншилт, `gofmt -l`; тест CI дээр (локалд ажиллуулаагүй).
