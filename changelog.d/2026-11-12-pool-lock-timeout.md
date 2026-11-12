### Changed — API-ийн pool-ийн холболт бүр `lock_timeout = 10s`-тэй (2026-11-12)

- **Юу:** pool-ийн холболт бүрд `statement_timeout`, `idle_in_transaction_session_timeout`-ийн
  хажууд гурав дахь session default — `lock_timeout = 10s` (`poolLockTimeout`) — тавигдана.
  Холболтын параметр тул асуулга бүрд нэмэлт өртөггүй. Орчны хувьсагчаар тохируулагдахгүй;
  lock-ийг удаан хүлээх ёстой код өөрийн транзакцад `SET LOCAL lock_timeout` тавина.
- **Яагаад:** урьд нь lock хүлээсэн statement-ийг зөвхөн `statement_timeout` (15 с) таслаж, 57014
  («цуцлагдсан асуулга») болж харагддаг байв — удаан асуулгаас ялгагдахгүй. Мөн
  `DB_STATEMENT_TIMEOUT=0` үед, эсвэл өөрийн транзакцад `statement_timeout`-ийг өсгөсөн урт ажил
  (байгууллага устгах, metering, тайлан) дотор lock-ийн хүлээлт огт хязгааргүй байв.
- **Яагаад 10 секунд:** миграцийн өөрийн хязгаартай (`migrationLockTimeout`, `pkg/migrate`) ижил,
  `statement_timeout`-оос бага. Түүнээс богино бол миграцийн `ALTER`-ийн ард дараалсан уншигч
  миграц бууж өгөхөөс өмнө өөрөө унах байсан.
- **Зан төлөв (оператор анзаарах):** lock-ийг 10 секундээс удаан хүлээсэн statement одоо
  **55P03** (`lock_not_available`, «canceling statement due to lock timeout») алдаагаар, урьдынхаас
  5 секундын өмнө унана; хэрэглэгчид урьдын адил ерөнхий 500. `statement_timeout`-ийг унтраасан
  суулгац, урт ажлууд дотор lock-ийн хүлээлт анх удаа хязгаартай болно.
- **Миграцид нөлөөгүй:** платформын миграц pool ашигладаггүй (`pkg/migrate` өөрийн холболттой,
  модулийнх `lock_timeout=10s`); API доторх модулийн миграц pool-ийн тохиргоог хуулж
  `lock_timeout`-оо өөрөө дарж бичдэг (`migrationConnConfig`) — утга нь мөн 10 с.
- **Acquire бүрийн нэмэлт round trip — хэвээр үлдээсэн:** `dbguard`-ийн `PrepareConn` холболт авах
  бүрд `set_config('role' …)`-ийг нэг удаа илгээдэг. Үүнийг «холболт аль хэдийн зөв role-той» гэсэн
  клиент талын санах ойгоор алгасах нь баталгаатай биш: session-ий `role`, `app.current_tenant`-ийг
  холболт дээр ажилласан дурын statement (`set_config(…, false)`, `RESET ROLE`, `DISCARD ALL`)
  өөрчилж чадна, тэгвэл алгассан холболт өмнөх хүсэлтийн tenant-тай очно — энэ багцын хаах гэсэн
  яг тэр алдаа. Тиймээс илүүдэл гэж батлах боломжгүй, хасаагүй.
- **Хаана:** [`pool.go`](../backend/internal/server/pool.go), `.env.example` (тайлбар). Migration
  байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр `TestPooledConnectionsBoundLockWaits` ба
  DB-тэй `TestThePoolsLockTimeoutReachesTheSession` (session `lock_timeout = 10s`,
  `statement_timeout = 15s` гэж мэдээлэх) —
  [`pool_test.go`](../backend/internal/server/pool_test.go).
