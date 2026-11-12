### Security — PUBLIC-ээс TEMPORARY ба `public` schema-ийн CREATE эрхийг хассан (2026-11-13)

- **Юу:** migration `00211_no_public_temp.sql` — `REVOKE TEMPORARY ON DATABASE <current_database()> FROM
  PUBLIC` (DO блок, `format('%I', ...)`), PUBLIC-д `public` schema дээр CREATE байвал түүнийг ч хасна.
  TEMPORARY-г ямар ч role-д буцааж өгөөгүй: цөмийн Go/SQL-д түр хүснэгт (`CREATE TEMP`, `ON COMMIT DROP`,
  `CopyFrom`) огт байхгүй. Эзэмшигч (миграц) ба superuser өөрийн эрхтэй үлдэнэ.
- **Яагаад:** runtime role ямар ч schema дээр CREATE-гүй тул `pg_temp` нь объект үүсгэх цорын ганц газар
  байв. Дурын SQL ажиллуулж чадсан session түр хүснэгт + trigger-ээр trigger-ийн гүнийг өсгөж, гүнээр
  хамгаалсан BEFORE trigger-ийг (append-only хүснэгт дээрх) тойрч болох байв (distribution-ий мэдэгдэл).
  Цөмийн append-only trigger-үүд (`operator_audit_append_only`, `audit_events_append_only`,
  `files_append_only`) `pg_trigger_depth()`-ээр шалгадаггүй — ийм загвар цөмд алга.
- **Distribution:** модулийн миграц API-ийн login role-ийн (`DATABASE_URL`) холболтоор ажилладаг
  (`appinstall.runModuleMigrations`). Тэр role эзэмшигч биш бөгөөд модулийн миграц түр хүснэгт
  ашигладаг бол 42501 авна — тэр role-д `GRANT TEMPORARY ON DATABASE ...` өөрөө өгөх хэрэгтэй (тэгвэл
  хамгаалалт тэр role-д хүрэхгүй).
- **Амьд сан:** зөвхөн ACL мөр өөрчлөгдөнө, нээлттэй session-ий одоо байгаа түр хүснэгт хэвээр. Миграцыг
  сангийн эзэмшигч эсвэл superuser ажиллуулах ёстой — өөр role бол REVOKE анхааруулга өгөөд юу ч хийхгүй.
- **Хэрхэн шалгасан:** `backend/db/migrations/public_temp_test.go` — PUBLIC ба runtime role бүр
  (`has_database_privilege`, `has_schema_privilege`) TEMPORARY/CREATE-гүй, `SET LOCAL ROLE`-оор
  `CREATE TEMP TABLE` ба `CREATE TABLE public.…` 42501. Зөвхөн CI дээр — локалд ажиллуулаагүй.
- **Үлдсэн:** 00210 өөр салбарт; тэр merge болох хүртэл энэ салбар дангаараа
  `TestMigrationNumbersAreUniqueAndUnbroken`-д «00209 → 00211» gap гэж улаан болно.
