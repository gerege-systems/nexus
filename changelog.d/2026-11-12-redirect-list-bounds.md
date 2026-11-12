### Fixed — OAuth клиентийн буцах хаягийн жагсаалт тоо, уртын хязгаартай (2026-11-12)

- **Юу:** OAuth/OIDC клиент бүртгэх, засахад (`ssoclients.Service.Normalise`) `redirect_uris` ба
  `post_logout_redirect_uris` тус бүр **50-аас илүүгүй**, хаяг бүр **2048 тэмдэгтээс илүүгүй**. Давбал 400:
  `a client may register at most 50 redirect_uris and 50 post_logout_redirect_uris`,
  `a redirect_uri may be at most 2048 characters` (утгыг нь хариунд буцааж бичихгүй).
- **Яагаад:** schema мөр бүрийн уртыг `varchar(n)`-ээр хязгаарладаг ч `text[]`, `jsonb`, `bytea` баганад
  хязгаар байхгүй (`schema_hygiene_test.go` зөвхөн `text`-ийг шалгадаг). Клиентээс шууд ирдэг `text[]`
  нь энэ хоёр багана; урьд нь зөвхөн хүсэлтийн биеийн 64 KiB хязгаар л барьдаг байв.
- **Шалгаад өөрчлөөгүй (аль хэдийн хязгаартай):** `grant_types`, `scopes` — зөвшөөрөгдсөн толиос л авна,
  давхардал хасагдана; `integrations.config` — бие 32 KiB (`integration/handlers.go`);
  `esign_settings.*` — бие 1 MiB (`signing/esign.go` `decodeJSON`); `audit_events.details`,
  `operator_audit.before/after`, `user_*_identities.claims`, `ai_knowledge.embedding` — сервер өөрөө
  бүтээдэг, клиентийн оролт биш.
- **Хаана:** [`ssoclients/service.go`](../backend/internal/workspace/ssoclients/service.go),
  [`errors.go`](../backend/internal/workspace/ssoclients/errors.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр `TestWhatARegistrationIsRefusedFor`-ийн дөрвөн
  шинэ мөр ([`service_test.go`](../backend/internal/workspace/ssoclients/service_test.go)).
- **Үлдсэн — өгөгдлийн сангийн хязгаар (загвар, энэ багцад хийгээгүй):** амьд өгөгдөл дээр хоёр
  алхмаар, тус тусдаа release-ээр.
  1. Одоо байгаа хамгийн их утгыг хэмжинэ (`SELECT max(cardinality(redirect_uris)),
     max(pg_column_size(details)) …`) — хязгаарыг түүнээс дээш тавина.
  2. Release A — шинэ бичилтийг шалгана, хуучин мөрийг уншихгүй (богино ACCESS EXCLUSIVE):
     - `ALTER TABLE workspace.oauth2_clients ADD CONSTRAINT oauth2_clients_redirect_uris_bound CHECK (cardinality(redirect_uris) <= 50 AND length(array_to_string(redirect_uris, '')) <= 102400) NOT VALID;`
     - `ALTER TABLE workspace.oauth2_clients ADD CONSTRAINT oauth2_clients_post_logout_bound CHECK (cardinality(post_logout_redirect_uris) <= 50 AND length(array_to_string(post_logout_redirect_uris, '')) <= 102400) NOT VALID;`
     - `ALTER TABLE workspace.oauth2_clients ADD CONSTRAINT oauth2_clients_lists_bound CHECK (cardinality(grant_types) <= 16 AND cardinality(scopes) <= 64) NOT VALID;`
     - `ALTER TABLE workspace.report_schedules ADD CONSTRAINT report_schedules_recipients_bound CHECK (cardinality(recipients) <= 50 AND length(array_to_string(recipients, '')) <= 16000) NOT VALID;`
     - `ALTER TABLE workspace.report_schedules ADD CONSTRAINT report_schedules_params_size CHECK (pg_column_size(params) <= 16384) NOT VALID;`
     - `ALTER TABLE workspace.integrations ADD CONSTRAINT integrations_config_size CHECK (pg_column_size(config) <= 65536) NOT VALID;`
     - `ALTER TABLE workspace.audit_events ADD CONSTRAINT audit_events_details_size CHECK (pg_column_size(details) <= 65536) NOT VALID;`
     - `ALTER TABLE operator.operator_audit ADD CONSTRAINT operator_audit_state_size CHECK (pg_column_size(before) <= 262144 AND pg_column_size(after) <= 262144) NOT VALID;`
     - `ALTER TABLE registry.user_eid_identities ADD CONSTRAINT user_eid_identities_claims_size CHECK (pg_column_size(claims) <= 65536) NOT VALID;` (мөн `user_sso_identities`)
     - `ALTER TABLE workspace.esign_documents ADD CONSTRAINT esign_documents_pdf_size CHECK (octet_length(original_pdf) <= 26214400 AND (signed_pdf IS NULL OR octet_length(signed_pdf) <= 31457280)) NOT VALID;` (мөн `esign_sign_sessions`-ийн PDF баганууд, `esign_settings`-ийн jsonb)
  3. Release B — хүснэгт бүрд `ALTER TABLE … VALIDATE CONSTRAINT …;` (SHARE UPDATE EXCLUSIVE,
     бичилтийг зогсоохгүй; хуучин мөр зөрчвөл унана — тиймээс 1-р алхам).
  - `pg_column_size` шахагдсан хэмжээг буцаадаг; яг хэмжээ хэрэгтэй бол `octet_length(col::text)`.
  - `workspace.report_schedules`-ийг цөм өөрөө HTTP-ээр авдаггүй (`nexus.ReportSchedules` гэрээгээр
    модуль бичнэ); апп талын хязгаар тавихад `pkg/nexus`-д шинэ алдаа экспортлох хэрэгтэй тул
    тусдаа ажил.
