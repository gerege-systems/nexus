### Security — Эрх ба нэвтрэх аргын өөрчлөлтийн audit мөр өөрчлөлттэйгөө нэг транзакцид бичигдэнэ (2026-11-12)

- **Юу:** `workspace.audit_events`-ийн мөрийг өөрчлөлтийн транзакц дотор, commit-оос өмнөх сүүлийн
  statement болгон бичдэг `audit.RecordTx(ctx, tx, tenantID, userID, action, resource, details) error`
  нэмэгдсэн. Мөр бичигдэхгүй бол өөрчлөлт буцаагдаж, хүсэлт 500 хариулна — өөрчлөлт ба мөр хоёулаа
  орно, эсвэл аль нь ч орохгүй.
  - Транзакцид шилжсэн: үүрэг үүсгэх, засах, устгах, үүргийн эрх, гишүүний үүрэг, админ болгох
    (гишүүн нэмэх, идэвхжүүлэх) ба хасах (`access.*`, `writeAccessChange` дотор); нууц үг солих, анх
    тавих, сэргээх (`profile.password_*`, `auth.password_set`); хоёр дахь хүчин зүйл асаах, унтраах;
    passkey нэмэх, хасах; дээд байгууллагын мэдүүлэг, батлах, татгалзах, хасах — **үйлдэл хийсэн талын**
    мөр.
  - Best effort хэвээр (`audit.Record`): нэвтрэлт, session, суулгац, OAuth2, профайлын бусад өөрчлөлт,
    мөн холбоосын **нөгөө байгууллагын** мөр. Шалтгаан: dbguard холболтыг нэг байгууллагад холбодог тул
    нэг транзакц нөгөө талын `tenant_isolation`-ыг давахгүй, хоёр chain lock эсрэг дарааллаар авбал
    deadlock болно.
  - `audit.Record`-ийн хугацаа 1 с-ээс 5 с (`writeTimeout`) болсон; бичигдээгүй мөр WARN биш ERROR-оор
    (зөвхөн event-ийн нэр, байгууллагын id) логлогдож, `audit_record_failures_total{event}` тоологч
    нэмэгдэнэ.
- **Яагаад:** audit мөр өөрчлөлтийн дараа pool дээр 1 с-ийн хязгаартай, алдаа нь зөвхөн WARN байсан
  тул ачаалал, түгжээний өрсөлдөөнд эрх, нэвтрэх аргын өөрчлөлтийн мөр чимээгүй алга болж, hash chain
  мөн л зөв шалгагддаг байв (chain нь байгаа мөрүүд дээр). Консолын `operator.Record` аль хэдийн нэг
  транзакцид бичдэг — тэр жишгийг дагав.
- **Түгжээ:** chain-ийн триггер (`workspace.audit_events_chain`) байгууллага тус бүрийн advisory lock
  авна (байгууллагагүй мөрүүд нэг нийтийн `platform` lock). Мөр нь сүүлийн statement тул lock зөвхөн
  commit хүртэл баригдана, түүнийг барьж байхдаа өөр мөрийн түгжээ хүлээхгүй — deadlock-ийн дараалал
  үүсэхгүй. Өрсөлдөөнд lock удаан хүлээвэл (pool-ийн `lock_timeout` 10 с) өөрчлөлт 500-аар буцна.
- **Хаана:** `backend/internal/workspace/audit/audit.go`, `access/access_change.go`, `access/recovery.go`,
  `profile/{password,twofactor,organisation,parent_link}.go`, `auth/passkey.go`,
  `platform/telemetry/business.go`. Migration байхгүй.
- **Шалгасан:** `audit/audit_tx_db_test.go` (tenant role-оор: rollback → мөргүй, commit → нэг мөр, chain
  зөв, өөр байгууллагын мөр 42501), `access/audit_in_tx_db_test.go` (chain lock барьж байхад үүрэг
  үүсгэхэд 500, үүрэг ч, мөр ч үүсээгүй; амжилттай үед яг нэг мөр, chain зөв), `audit/audit_failures_test.go`
  (тоологч). CI дээр.
- **Үлдсэн:** гарын үсгийн ёслол (`signing.completeSigned`) `audit_events`-д бичдэггүй (нотолгоо нь
  `esign_signature_logs`); join request-ээр гишүүн нэмэх, SDK-ийн `SetActive`, хувь хүний API түлхүүр
  `audit_events`-д мөргүй — тусдаа шийдвэр. Тоологчийг alert-д холбоогүй.
