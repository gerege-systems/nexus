### Fixed — e-ID ёслол дуусах ба баримт «гарын үсэгтэй» болох нь нэг транзакц (2026-11-12)

- **Юу:** e-ID-ийн stamp амжилттай болсны дараах хоёр бичилт — ёслолыг `completed` болгох
  (`esign_sign_sessions`) ба баримтыг `SIGNED` болгох (`esign_documents`) — одоо шинэ
  `store.completeSigned` дотор нэг транзакцаар commit болно: хоёулаа бичигдэнэ, эсвэл аль нь ч
  бичигдэхгүй. Транзакц дотор зөвхөн хоёр `UPDATE` (ба юу ч хөдлөөгүй үед баримтын төлөвийг унших нэг
  `SELECT`) явна; e-ID руу хандах, PDF боловсруулах ажил бүгд түүнээс өмнө дууссан байдаг. Хуучин
  `completeSession` устсан; `markSigned` (HSM зам) өөрчлөгдөөгүй, зөвхөн `UPDATE` нь pool ба транзакцын
  аль алин дээр ажилладаг `signDocument` болж салсан.
- **Яагаад:** хоёр бичилт тус тусдаа autocommit statement байсан. Хооронд нь процесс зогсох, 25 секундын
  хугацаа дуусах, эсвэл хоёр дахь нь сангийн алдаа өгөхөд ёслол `completed`, баримт `PENDING` хэвээр
  үлддэг байв. Дахин оролдлого зөвхөн `state = 'stamping'` ёслолыг авдаг тул үүнийг юу ч засдаггүй,
  баримтыг дахин гарын үсэг зуруулахаар илгээж болдог байсан (гарын үсэгтэй PDF өөрөө ёслолын мөрөнд
  хадгалагдаж үлддэг тул алга болдоггүй).
- **Зан төлөв:**
  - Бичилт амжилтгүй болбол ёслол `stamping` хэвээр үлдэж, дараагийн ээлжит оролдлого (poll эсвэл 5
    минутын sweep, одоогийн backoff-оор) дахин хийнэ. `eidsign` бэлэн болсон баримтыг хадгалдаг тул
    давтан оролдлого ижил байтыг авна — e-ID дээр хоёр дахь stamp хийгдэхгүй. Алдаа давтагдсаар stamp-ийн
    цонх дуусвал ёслол хуучин журмаараа `failed` (`stamp_unavailable`) болж хаагдана.
  - Зэрэг хоёр оролдлого (эхний stamp ба sweep, эсвэл хоёр backend): ёслолын `UPDATE` нь
    `state IN ('pending','stamping')` нөхцөлтэй бөгөөд мөрийн түгжээг commit хүртэл барина. Хоёр дахь нь
    хүлээгээд, ёслол дууссаныг хараад юу ч бичихгүй буцна (алдаа биш).
  - Нэг баримт дээрх хоёр ёслол: баримтын `UPDATE` нь `status <> 'SIGNED'` нөхцөлтэй. Хоёр дахь ёслол
    `completed` болж, урьдын адил «superseded» гэж логлогдоно; эхний гарын үсэг хэвээр.
  - Ёслол явж байх хооронд баримт архивлагдсан бол ёслол `completed` болж (PDF ёслолын мөрөнд),
    гарын үсгийн логт `OK` + «document archived…» тайлбартай, аудитад `esign.document_signed` +
    `document_archived: true`-тай бичигдэнэ. Өмнө нь энэ тохиолдолд ёслол `completed` болоод алдаа
    буцааж, лог ба аудитад юу ч бичигддэггүй байв.
  - Баримтын бичилт тогтмол алдаа өгдөг бол (одоогийн оролтоор боломжгүй — гарын үсэг зурагчийн
    талбарууд ижил хэмжээтэй баганаас ирдэг) гарын үсэгтэй PDF ёслолын мөрөнд биш, зөвхөн `eidsign`-ий
    төлөвт үлдэнэ.
  - `documents_signed_total`: e-ID замд одоо `completeSigned` дотор тоологдоно — баримтад бичигдсэн бол
    `ok`, транзакц алдаа өгсөн оролдлого бүрд `error`.
- **RLS:** транзакц багцын бусад транзакцтай адил `s.db.Begin(ctx)`-ээр нээгдэнэ. `dbguard` холболтыг
  pool-оос авах мөчид (`PrepareConn`) role ба `app.current_tenant`-ийг тогтоодог тул транзакцын бүх
  statement нэг холболт, нэг binding дээр явна: poll-оос `gerege_nexus_tenant`, sweep-ээс платформын зам.
- **Хаана:** [`backend/internal/workspace/signing/store_sessions.go`](../backend/internal/workspace/signing/store_sessions.go)
  (`completeSigned`, `signInCeremony`),
  [`store_documents.go`](../backend/internal/workspace/signing/store_documents.go) (`signDocument`),
  [`stamping.go`](../backend/internal/workspace/signing/stamping.go) (`stamp`). Migration байхгүй.
  HSM зам (`handlers_hsm.go`) ёслолын мөр бичдэггүй, ганц `UPDATE`-тэй тул хоёр алхамт хэлбэр түүнд
  байхгүй — хөндөөгүй.
- **Хэрхэн шалгасан:** `gofmt -l .`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` локалд ногоон. Шинэ
  [`completion_db_test.go`](../backend/internal/workspace/signing/completion_db_test.go)-ийн долоон тест
  `TEST_DATABASE_URL` шаарддаг тул локалд алгасагдсан, **зөвхөн CI дээр ажиллана**: хоёр бичилт хоёулаа
  орох ба давтан дуудлага юу ч дахин бичихгүй; хоёр дахь бичилтэд сангийн алдаа (`22001`) гаргахад аль нь ч
  орохгүй, дараагийн оролдлого хоёуланг бичих; нэг ёслолыг найман зэрэг оролдлого нэг л удаа бичих; нэг
  баримтын хоёр ёслолоос нэг нь `signed`, нөгөө нь `superseded`; архивлагдсан баримт; `dbguard`-тай
  pool-оор `gerege_nexus_tenant` role дор (өөр байгууллагын session юу ч хөдөлгөхгүй, өөрийнх нь хоёуланг
  бичнэ); мөн mock e-ID-тэй `stamp`-ийг бүтнээр нь (алдаа → `stamping` хэвээр → ээлж ирэхэд зэрэг хоёр
  дуудлагаас нэг нь авч, гарын үсэг нэг удаа логлогдоно).
- **Үлдсэн:**
  - Хуучин кодоор гацсан мөр (ёслол `completed`, баримт `PENDING`) үлдсэн байж болно. Sweep-д автомат
    засвар **нэмээгүй**: энэ нөхцөлийг дэмжих индекс алга (баримтын `status`, ёслолын
    `state = 'completed'` аль алинд нь) тул 5 минут тутам бүх байгууллагын баримт эсвэл ёслолыг бүтнээр
    нь уншина, индекс нэмэхэд migration хэрэгтэй; дээр нь энэ засвараас хойш ийм мөр шинээр үүсэхгүй —
    нэг удаагийн цэвэрлэгээ. Оператор дараахыг superuser эсвэл `BYPASSRLS`-тэй role-оор ажиллуулна:
    хоёр хүснэгт `FORCE ROW LEVEL SECURITY`-тэй, policy нь зөвхөн апп-ын role-уудад бичигдсэн тул
    хүснэгтийн эзэн ч policy-гүй бол алдаагүйгээр 0 мөр харна — `SET row_security = off` нь тэр үед
    чимээгүй шүүхийн оронд алдаа өгүүлнэ. (**Энэ query-нүүдийг санд ажиллуулж шалгаагүй**; `UPDATE`-ийн
    мөрийн тоо эхний query-гийн ялгаатай баримтын тоотой тэнцэхийг харж байж `COMMIT` хийнэ.)

    ```sql
    SET row_security = off;

    -- Илрүүлэх
    SELECT s.tenant_id, s.id AS session_id, d.id AS document_id, s.completed_at
      FROM workspace.esign_sign_sessions s
      JOIN workspace.esign_documents d ON d.id = s.document_id AND d.tenant_id = s.tenant_id
     WHERE s.state = 'completed' AND s.signed_pdf IS NOT NULL
       AND d.status <> 'SIGNED' AND d.deleted_at IS NULL
     ORDER BY s.completed_at;

    -- Засах: баримт бүрд хамгийн эрт дууссан ёслолынх нь гарын үсгийг бичнэ
    BEGIN;
    UPDATE workspace.esign_documents d
       SET status = 'SIGNED', provider = 'EID', signed_pdf = s.signed_pdf,
           signer_name = s.signer_name,
           signer_reg_no = substring(s.signer_etsi from position('-' in s.signer_etsi) + 1),
           signer_etsi = s.signer_etsi, on_behalf_of_etsi = s.on_behalf_of_etsi,
           on_behalf_of_name = s.on_behalf_of_name, signed_at = s.completed_at
      FROM (SELECT DISTINCT ON (document_id) document_id, tenant_id, signed_pdf, signer_name,
                   signer_etsi, on_behalf_of_etsi, on_behalf_of_name, completed_at
              FROM workspace.esign_sign_sessions
             WHERE state = 'completed' AND signed_pdf IS NOT NULL AND document_id IS NOT NULL
             ORDER BY document_id, completed_at) s
     WHERE d.id = s.document_id AND d.tenant_id = s.tenant_id
       AND d.status <> 'SIGNED' AND d.deleted_at IS NULL;
    COMMIT;
    ```

  - Commit санд орсон боловч хариу нь клиентэд хүрээгүй (хугацаа яг дууссан) тохиолдолд ёслол ба баримт
    хоёулаа зөв бичигдсэн байх боловч гарын үсгийн лог ба аудитын мөр бичигдэхгүй — аудит commit-ийн
    дараа best-effort бичигддэг нь тусдаа олдвор, энд хөндөөгүй.
