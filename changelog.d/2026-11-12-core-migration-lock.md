### Fixed — цөмийн migration нэг дор ганц л ажиллана, lock-ийг 10 секундээс удаан хүлээхгүй (2026-11-12)

- **Юу:** `cmd/migrate` (`pkg/migrate.Run`) цөмийн migration-ыг ажиллуулахдаа
  - холболт бүрд `lock_timeout = 10s` тавина (урьд нь зөвхөн модулийн migration-д байсан);
  - goose-ийн session advisory lock-ийг (`lock.DefaultLockID`, модулийн migration авдагтай **ижил**
    түлхүүр) тусдаа холболт дээр авч, `goose.RunContext` дуустал барина. Lock завгүй бол секунд
    тутам, 5 минут хүртэл шалгаад `another migration run holds the migration lock (waited 5m0s; this
    run applied nothing)` алдаатай, 1 кодоор гарна;
  - `version` команд lock авахгүй (зөвхөн уншина).
- **Яагаад:** цөмийн migration goose-ийн global API-аар, `lock_timeout`-гүй, ямар ч түгжээгүй явдаг
  байв. Хоёр `migrate up` зэрэг эхэлбэл (compose-ийн хоёр хуулбар, deploy-той зэрэгцсэн гар команд)
  хоёулаа ижил хувилбарыг уншаад дараагийн файлыг хоёулаа ажиллуулж, хожигдсон нь нөгөөгийнхөө дөнгөж
  үүсгэсэн зүйл дээр унана. Завгүй хүснэгт дээрх `ALTER TABLE` / `CREATE INDEX` урт транзакцийн ард
  хязгааргүй дараалалд орж, араас нь ирсэн бүх хүсэлтийг зогсооно.
- **Зан төлөв өөрчлөгдсөн:** амьд ачаалалтай хүснэгтийн lock-ийг 10 секундэд авч чадаагүй migration
  одоо `lock_timeout`-оор **унана** (файл нь rollback болно, хүснэгт хэвээр) — deploy улаан болно,
  шалтгааныг (урт транзакц) арилгаад дахин ажиллуулна. Урьд нь чимээгүй хүлээдэг байсан.
- **Хаана:** [`pkg/migrate/migrate.go`](../backend/pkg/migrate/migrate.go) — `openForMigration`,
  `withMigrationLock`; модулийн migration мөн тэр `*sql.DB`-г ашиглана. Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй
  [`lock_db_test.go`](../backend/pkg/migrate/lock_db_test.go): өөр session lock-ийг барьж байхад `up`
  `errLockHeld`-ээр унах, `version` хүлээхгүй, lock суллагдсаны дараа `up` амжилттай, дууссан run
  lock-оо үлдээхгүй; migration-ы session `SHOW lock_timeout` = `10s`.
- **Үлдсэн (L1-ийн код биш хэсэг):** baseline-ийн тэнцлийг нотлох `scripts/check-migration-baseline.sh`
  репод байхгүй — сэргээх эх байхгүй тул хөндөөгүй; `TestEveryMigrationCanBeRolledBack` зөвхөн
  `-- +goose Down` тэмдгийг шалгадаг; модулийн түүхийн хүснэгт app id-ийн сүүлийн хэсгээр нэрлэгддэг
  (`a.b.billing`, `x.y.billing` нэг түүхтэй) — нэрийг солих нь одоо байгаа түүхүүдийг шилжүүлэх
  ажил; `gerege_nexus_api`, `monitoring` роль нууц үггүй `LOGIN`; deploy-д нөөцлөх алхам байхгүй.
