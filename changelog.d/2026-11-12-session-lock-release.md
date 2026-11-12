### Fixed — тайлагдаагүй advisory lock-той холболт pool руу буцахгүй (2026-11-12)

- **Юу:** session түвшний advisory lock-оор хамгаалагдсан дөрвөн sweep (модулийн үечилсэн ажил,
  тайлангийн хуваарь, аппын авто-шинэчлэл, хуучин e-ID нууц үгийн цэвэрлэгээ) lock-оо тайлж
  чадаагүй бол холболтоо **хаана**. Урьд нь зөвхөн WARN бичээд холболтыг pool руу буцаадаг байв.
- **Яагаад:** session lock нь кодынх биш, холболтынх. Тайлах асуулга холболтыг эвдэлгүйгээр унаж
  болно (цуцлагдсан statement, аль хэдийн дууссан context) — тэр үед pgxpool холболтыг өөрөө
  устгахгүй, lock нь pool тэр холболтыг барьсан хугацааны турш үлдэнэ. Энэ хооронд бүх replica дээр
  `pg_try_advisory_lock` `false` буцааж, sweep хаана ч ажиллахгүй, алдаа ч гарахгүй. Хуучин тайлбар
  «pool холболтыг хаахад lock суллагдана» гэж байсан нь хэзээ гэдгийг хэлээгүй.
- **Хэрхэн:** `dbguard.ReleaseSessionLock(ctx, conn, key)` — unlock амжилтгүй бол
  `conn.Conn().Close` дуудна (5 секундын хязгаартай). Хаагдсан холболтыг pgxpool `Release` дээр
  pool-д буцаалгүй устгадаг, сервер session-тэй нь хамт lock-ийг суллана. Алдаа дуудагчид буцаж,
  урьдын адил **нэг** WARN мөр болно («…could not release … lock», одоо «its connection was closed
  instead» гэсэн шалтгаантай).
- **Хаана:** [`sessionlock.go`](../backend/internal/platform/dbguard/sessionlock.go) (шинэ);
  дуудагчид [`modulejobs.go`](../backend/internal/server/modulejobs/modulejobs.go),
  [`scheduler.go`](../backend/internal/workspace/reporting/scheduler.go),
  [`autoupdate.go`](../backend/internal/workspace/appinstall/autoupdate.go),
  [`eid_password.go`](../backend/internal/workspace/accounts/eid_password.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй
  `TestALockThatCannotBeReleasedGoesWithItsConnection`
  ([`sessionlock_db_test.go`](../backend/internal/platform/dbguard/sessionlock_db_test.go)): дууссан
  context-оор unlock унахад холболт хаагдсан байх, өөр session lock-ийг авч чадах; амжилттай
  тайлалт холболтыг нээлттэй үлдээх.
- **Үлдсэн:** unlock-ийн context урьдын адил `context.WithoutCancel`, клиент талын хугацааны
  хязгааргүй; энэ засвар түүнийг өөрчлөөгүй.
