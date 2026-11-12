### Security — багцын DB role-ийн нууц үг SQL-ийн бичвэрт орохгүй (2026-11-12)

- **Юу:** package-runner багцын role-ийг бэлдэхдээ `ALTER ROLE … PASSWORD`-д нууц үгийг өөрийг нь
  биш, түүний **SCRAM-SHA-256 verifier**-ийг (`SCRAM-SHA-256$4096:<salt>$<StoredKey>:<ServerKey>`)
  илгээнэ. PostgreSQL ийм хэлбэрийн утгыг дахин hash хийлгүй тэр чигээр нь хадгалдаг — өөрөө
  тооцоолох байсан зүйлийг нь л урьдчилж өгч байгаа хэрэг. Literal-ийг гараар `'%s'` болгож биш,
  pgx-ийн өөрийн quoting-оор (simple protocol-ийн аргумент) бичвэрт оруулна.
- **Яагаад:** utility statement bind параметр авдаггүй тул бичвэр нь серверт бүтнээрээ очно. Урьд нь
  тэр бичвэрт цэвэр нууц үг байсан: серверийн лог (`log_statement = ddl`/`all`, алдаатай
  statement), `pg_stat_statements` түүнийг харуулж чадна. Нууц үг hex тул injection байгаагүй ч
  quoting нь гар аргаар байв.
- **Хэрхэн:** `scramVerifier` (stdlib `crypto/pbkdf2`, шинэ хамааралгүй). Salt нь нууц үгтэй адил
  `PACKAGE_SECRET`-ээс гарна (`passwordSalt`) — deploy бүрийн өмнөх бэлтгэл яг ижил statement
  илгээнэ; SCRAM-ийн salt нууц биш (сервер нэвтрэх оролдлого бүрд өгдөг). Нууц үг өөрөө өөрчлөгдөөгүй,
  зөвхөн багцын `DATABASE_URL`-д явна.
- **Шалгасан зүйл (өөрчлөлтгүй):** package-runner-ийн pool tracer/query logger-гүй
  (`pgxpool.New`), pgx-ийн алдаа statement-ийн бичвэрийг агуулдаггүй (зөвхөн серверийн мессеж +
  SQLSTATE) — тиймээс `operator.packages.last_error` болон лог руу бичвэр очдоггүй. Кодод энэ тухай
  тайлбар нэмсэн.
- **Зан төлөв (оператор анзаарах):** role-ийн хадгалагдсан нууц үг одооноос үргэлж SCRAM хэлбэртэй.
  `password_encryption = md5`-тай хуучин серверт урьд нь md5 hash хадгалагддаг байсан бол дараагийн
  deploy-оор SCRAM болно; `pg_hba.conf`-ийн `md5` арга SCRAM verifier-тэй автоматаар SCRAM-аар
  ажилладаг тул багцын драйвер SCRAM дэмждэг л байх ёстой (pgx, libpq ≥ 10 дэмждэг). PostgreSQL 14+
  анхдагчаар аль хэдийн SCRAM тул ихэнх суулгацад ялгаагүй.
- **Хаана:** [`runner.go`](../backend/internal/server/packagerunner/runner.go) (`provision`,
  `passwordSalt`, `scramVerifier`). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`; RFC 7677-ийн жишээ векторыг (`pencil`) гараар
  тооцож серверийн гарын үсэг `v=6rriTRBi…` таарсныг тулгасан. CI дээр
  `TestTheVerifierIsTheOneSCRAMDescribes`, DB-тэй
  `TestAPackagesPasswordReachesTheDatabaseOnlyAsItsVerifier` (`pg_authid.rolpassword` нь илгээсэн
  verifier-тэй байт байтаар тэнцүү) ба хуучин `TestAPackagesRoleOwnsItsSchemaAndNothingElse`
  (буцсан хаягаар нууц үгээрээ нэвтэрч чадах) —
  [`runner_test.go`](../backend/internal/server/packagerunner/runner_test.go).
- **Үлдсэн:** цэвэр нууц үг контейнерийн орчинд (`DATABASE_URL`) байсаар — Docker-ийн
  `inspect`-ээр харагдана; энэ нь загварын хэсэг. `provision`-ийн бусад statement role-ийн нэрийг
  `'%s'`-ээр оруулдаг хэвээр — нэр нь нууц биш, slug-ийн regex-ээр хязгаарлагдсан.
