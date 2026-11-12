### Security — багцын `DATABASE_URL` эзний хаягаас юу ч авахгүй, role нь шалгагдана (2026-11-12)

- **Юу:** package-runner багцад өгөх `DATABASE_URL`-ийг эзний (owner) хаягийн хэрэглэгч/нууц үгийг
  сольж биш, **нэрлэсэн хэсгүүдээс** угсарна (`packageDSN`): багцын role ба нууц үг, host:port
  (`PACKAGE_DB_HOST` эсвэл эзний холболтын host/port), өгөгдлийн сангийн нэр, мөн эзний хаяг URL
  бөгөөд `sslmode` нэрлэсэн бол зөвхөн тэр. Хаяг өгөхийн өмнө role-ийг сангаас асууж
  (`assertPackageRole`), багцын role-оос илүү бол татгалзана.
- **Яагаад (баталгаажсан):** хуучин код `url.Parse(эзний DSN)` → `u.User` солих байсан тул эзний
  хаягийн үлдсэн бүх зүйл контейнерийн орчинд очдог байв:
  - query string-ийн бүх параметр — `options`, `search_path` (role-ийн `ALTER ROLE … SET
    search_path`-ийг дарна), `application_name`, `sslcert`/`sslkey`/`sslrootcert`-ийн зам;
  - `?user=…&password=…` хэлбэрийн эзний нэвтрэх эрх — pgx-д query нь authority-г дардаг тул багц
    **эзнээр** холбогдох байсан;
  - keyword хэлбэрийн DSN (`host=… user=… password=…`) солих authority-гүй тул эзний нууц үгтэй
    бүтнээрээ (эвдэрхий URL болж) очдог байсан;
  - `url.Parse` унавал алдааны бичвэр нь DSN өөрөө — `operator.packages.last_error` ба лог руу.
  Ердийн `postgres://user:pass@host/db?sslmode=…` хэлбэрт нууц үг алдагддаггүй байсан; role-ийн загвар
  өөрөө (тусдаа role, өөрийн schema, `NOINHERIT`, `_tenant` дэд role) зөв тул migration, загварын
  өөрчлөлт шаардаагүй.
- **Role-ийн шалгалт:** `SUPERUSER`/`BYPASSRLS`/`CREATEROLE`/`CREATEDB`/`REPLICATION` атрибутгүй,
  өөрийн `<role>_tenant` ба `gerege_nexus_public`-аас **өөр ямар ч role-ийн гишүүн биш**
  (`pg_has_role … 'MEMBER'`, шууд ба дамжсан), өөрийн schema-аас өөр schema эзэмшдэггүй, сангийн
  эзэн биш байх. Зөрвөл `refused: role … is a member of …` г.м. алдаа `last_error`-т бичигдэж,
  контейнер асахгүй.
- **Зан төлөв (оператор анзаарах):**
  - эзний DSN-ээс багцад `sslmode`-оос өөр параметр дамжихгүй. `sslrootcert`-ийн зам дамжихгүй
    тул `verify-ca`/`verify-full` үед багц өөрийн image-ийн root CA-аар шалгана;
  - эзний DSN keyword хэлбэртэй бол `sslmode` дамжихгүй (драйверын анхдагч);
  - runner unix socket-оор холбогддог бөгөөд `PACKAGE_DB_HOST` хоосон бол бэлтгэл тодорхой алдаагаар
    зогсоно (урьд нь ажиллахгүй хаяг үүсдэг байсан);
  - багцын role-д гараар өөр role олгосон суулгацад дараагийн deploy татгалзана — тэр эрхийг
    `REVOKE` хийх хэрэгтэй.
- **Хаана:** [`runner.go`](../backend/internal/server/packagerunner/runner.go) (`provision`,
  `assertPackageRole`, `packageDSN`, `ownerSSLMode`). Migration, баримтын өөрчлөлт байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр `TestAPackagesAddressCarriesNothingOfTheOwners`
  (query дахь нэвтрэх эрх, `options`/`search_path`, keyword хэлбэр, `PACKAGE_DB_HOST`, IPv6, сангийн
  нэргүй хаяг, unix socket) ба DB-тэй `TestARoleThatIsMoreThanAPackagesIsRefused` (платформын
  tenant role-ийн гишүүн, хоёр дахь schema-ийн эзэн → хаяг өгөхгүй; буцаасны дараа дахин ажиллана) —
  [`runner_test.go`](../backend/internal/server/packagerunner/runner_test.go). Хуучин
  `TestAPackagesRoleOwnsItsSchemaAndNothingElse` шинэ хаягаар нэвтэрнэ.
- **Үлдсэн:** `PGSSLMODE` орчны хувьсагчаар тавьсан эзний `sslmode` багцад дамжихгүй (урьд нь ч
  дамждаггүй байсан). Role өөрийн schema-аас гадуур хүснэгт эзэмшдэг эсэхийг шалгаагүй — зөвхөн
  schema ба сангийн эзэмшил.
