### Security — `DATABASE_URL` superuser руу унахаа больж, эрх ихтэй login role консолд анхааруулга болсон (2026-11-13)

- **Юу:**
  - `backend/internal/server/run.go`-ийн `postgres:postgrespassword@localhost` fallback хасагдсан
    (`databaseURL`). `DATABASE_URL` тавиагүй бол API ямар ч орчинд асахгүй, алдаа нь хувьсагчийг нэрлэнэ
    (production-д `config.ValidateProduction` өмнөх шигээ түрүүлж татгалзана).
  - `.env.example`-ийн `DATABASE_URL` одоо эрхгүй `gerege_nexus_api` role руу заана (`<password>` placeholder),
    нууц үг өгөх алхам (`\password gerege_nexus_api`), `cmd/migrate` эзэмшигч role-оо тусад нь авах ёстойг бичсэн.
  - `docker-compose.yml`: Postgres, Redis, API-ийн порт зөвхөн `127.0.0.1` дээр нийтлэгдэнэ (контейнер
    хоорондын сүлжээ өөрчлөгдөөгүй). `backend`-ийн `DATABASE_URL` нь `${API_DATABASE_URL:-<postgres>}` —
    `docker compose up` шинэ volume дээр урьдын адил ажиллана, нууц үг өгсний дараа `.env`-д
    `API_DATABASE_URL` тавибал API `gerege_nexus_api`-аар холбогдоно.
  - API-ийн login role superuser, BYPASSRLS, тийм role болж чадах, **эсвэл RLS-тэй хүснэгтийн эзэмшигч**
    (шинэ шалгалт, `dbguard.loginRoleStatement`) бол консолын нүүр хуудасны тохиргооны анхааруулгад монгол +
    англи мөр нэмэгдэнэ (`privilegedLoginWarning`, `backend/internal/server/warnings.go`). Эхлэлийг
    зогсоохгүй — ERROR лог ба `db_login_role_privileged` хэвээр.
- **Яагаад:** API анхдагчаар superuser-ээр холбогдож RLS-ийг зөвлөмж төдий болгодог, production-д энэ нь
  зөвхөн нэг лог мөр байсан; dev compose superuser Postgres, нууц үггүй Redis-ийг бүх интерфейс дээр нээдэг
  байв (дотоод шинжилгээ database M1, security M12). Эхлэлийг зогсоох нь буцаалтгүй deploy-д эрсдэлтэй тул
  анхааруулгаар шийдсэн.
- **Оператор анзаарах зүйл:** суулгацын API `postgres` (эсвэл хүснэгт эзэмшдэг role)-оор холбогдож байвал
  консолын нүүрэнд шинэ анхааруулга гарна; хүснэгт эзэмшдэг ч superuser биш role-тай суулгацад
  `db_login_role_privileged` 0-ээс 1 болж ERROR лог гарч эхэлнэ. Локалд compose-ийн портууд LAN-аас
  (жишээ нь утаснаас хост IP-ээр) хүрэхгүй болсон. `DATABASE_URL`-гүй `go run ./cmd/api` одоо асахгүй
  (README-ийн заавар шинэчлэгдсэн).
- **Хаана:** `backend/internal/server/{run,server,warnings}.go`, `backend/internal/platform/dbguard/dbguard.go`
  (+ `dbguard_test.go`-ийн каталогийн асуулга), `.env.example`, `docker-compose.yml`, `README.md`,
  [Ажиллагаа — API-ийн өгөгдлийн сангийн role](../docs/OPERATIONS.md#api-ийн-өгөгдлийн-сангийн-role).
- **Хэрхэн шалгасан:** `backend/internal/server/login_role_test.go` — `DATABASE_URL`-гүй үед хувьсагчийг
  нэрлэсэн алдаа (DSN-гүй); анхааруулга эрх ихтэй үед нэмэгдэж, эрхгүй / probe хийгээгүй үед нэмэгдэхгүй;
  `warnAboutLoginRole` guard-ийг дагана. `TestProbeReportsAPrivilegedLoginRole` эзэмшлийн шалгалттай
  нийцнэ. Зөвхөн CI дээр гүйнэ — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** prod-ийн бодит login role эндээс шалгагдаагүй. `backend/pkg/migrate/migrate.go`, `makefile`,
  `scripts/dev-packages.sh` дахь superuser DSN (migrate-д эзэмшигч хэрэгтэй) хөндөгдөөгүй. Session-гүй
  замуудын `platform_path` (бүх мөр) хэвээр — тусдаа ажил. `pack.json` хуучирсан (README, docs) — CI-ийн
  artifact-аас дахин үүсгэнэ.
