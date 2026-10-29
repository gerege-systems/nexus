-- Гэр бүлгүй хүн өөрийн NULL-тенант аудит мөрөө уншиж чадахгүй байсныг засна.
--
-- 00043-ийн `tenant_isolation` бодлого: `USING (tenant_id = NULLIF(current_setting(
-- 'app.current_tenant', true), '')::uuid)`. Аль ч тал нь NULL үед PostgreSQL-ийн
-- гурван утгат логикоор `NULL = NULL` нь TRUE биш, UNKNOWN болж мөрийг нуудаг.
--
-- Байгууллагагүй хүн (dbguard-ийн «person path»: session-д тенант байхгүй,
-- `app.current_tenant` хоосон) хийсэн үйлдэл бүрийг audit.Record нь
-- audit.NoTenant-аар, өөрөөр хэлбэл `tenant_id = NULL`-аар бичдэг (00043,
-- internal/workspace/audit/audit.go). Ийм хүний session нь мөн `tenant_id
-- IS NULL` тул дээрх харьцуулалт хэзээ ч биелэхгүй — тэр хүн өөрийн бичсэн
-- мөрөө хэзээ ч уншиж чадахгүй. Шинэ `GET /api/v1/profile/dashboard`
-- (internal/workspace/profile/dashboard.go) яг ийм хүмүүст зориулагдсан тул
-- зорилтот хэрэглэгчдийнхээ хувьд яг үргэлж хоосон хариу өгдөг байв.
--
-- ХЭМЖЭЭ НЬ ХҮН, ТЕНАНТ БИШ.
--
-- Энд тенантаар тусгаарлах зүйл алга: `tenant_id IS NULL` мөр бүр аль ч
-- байгууллагад харьяалагдахгүй. Тусгаарлах цорын ганц зүйл бол хэн бичсэн
-- бэ гэдэг — яг 00102-ийн `person_isolation` бодлогын дүрэм (хүнээр
-- тусгаарлагдах). Тиймээс шинэ бодлого нь давхар шалгалттай: `tenant_id
-- IS NULL` (зөвхөн платформын мөр, тенантын мөрөнд хамаарахгүй) БА `user_id`
-- нь дуудагчийн өөрийнх нь.
--
-- `user_id` нь UUID биш TEXT (00043: аудит нь устгагдсан хэрэглэгч,
-- "device:<id>" гэх мэт UUID бус утгыг ч санадаг ёстой тул), тиймээс
-- 00102-оос ялгаатай `::uuid`-руу хөрвүүлэхгүй — хоёр талыг ч TEXT хэвээр
-- нь харьцуулна.
--
-- Хуучин `tenant_isolation` бодлого хэвээр үлдэнэ: PostgreSQL-ийн олон
-- permissive бодлого нь OR-оор нийлдэг тул тенанттай мөрийг унших
-- чадвар өөрчлөгдөхгүй, зөвхөн NULL-тенант мөрийг хэн бичсэн хүн нь
-- унших боломж нэмэгдэнэ.

-- +goose Up
CREATE POLICY person_isolation ON workspace.audit_events TO gerege_nexus_tenant
    USING (tenant_id IS NULL AND user_id = NULLIF(current_setting('app.current_user', true), ''))
    WITH CHECK (tenant_id IS NULL AND user_id = NULLIF(current_setting('app.current_user', true), ''));

-- +goose Down
DROP POLICY IF EXISTS person_isolation ON workspace.audit_events;
