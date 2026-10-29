-- `report_grants`-ийн бодлогыг үйлдэл тус бүрээр нь хуваана: хүлээн авагч тал
-- өөрийнхөө хүсэлтийг өөрөө зөвшөөрч чадахгүй болно.
--
-- 00046-ийн `tenant_isolation` нэг FOR ALL бодлого байв:
--
--     USING      (grantor = одоогийн тенант OR grantee = одоогийн тенант)
--     WITH CHECK (grantee = одоогийн тенант OR grantor = одоогийн тенант)
--
-- USING нь зөв — хоёр тал өөрт хамаарах мөрөө харна (ListGrants үүн дээр
-- тулгуурладаг). WITH CHECK нь 00046-ийн өөрийнх нь тайлбарт бичсэнтэй зөрдөг:
-- тайлбар «WITH CHECK нь ЗӨВХӨН grantee-г зөвшөөрнө … зөвшөөрөх нь UPDATE
-- бөгөөд түүнийг доорх тусдаа бодлого зохицуулна» гэсэн ч тийм бодлого хэзээ ч
-- бичигдээгүй. Үр дүн нь: `gerege_nexus_tenant` дээр grantee талаар bind
-- хийгдсэн session нь
--
--   * `accepted_at`-тай мөр шууд INSERT хийх, эсвэл
--   * өөрийн хүлээгдэж буй хүсэлт дээр `accepted_at = now()` UPDATE хийх
--
-- боломжтой байв — өөрөөр хэлбэл эзэмшигчийн зөвшөөрөлгүйгээр түүний өгөгдлийг
-- нэгдсэн тайланд (ActiveGrants → RunConsolidated) татна. Өнөөдөр үүнийг
-- зөвхөн Go хаадаг: `Request` нь accepted_* бичдэггүй, `Accept` нь
-- `grantor_tenant_id = $2` гэж шүүдэг (кодын тайлбар өөрөө «without this clause
-- a grantee could accept their own request» гэж хүлээн зөвшөөрсөн). Энэ
-- migration нь тэр дүрмийг сүүлчийн хана болох өгөгдлийн санд буулгана.
--
--
-- ШИНЭ ХЭЛБЭР.
--
--   tenant_isolation      FOR SELECT  хоёр тал харна (өмнөх USING, хэвээр).
--   report_grant_request  FOR INSERT  зөвхөн grantee, зөвхөн хүлээгдэж буй
--                                     мөр: accepted_*, revoked_at хоосон.
--   report_grant_answer   FOR UPDATE  хоёр тал хүрнэ; grantor юуг ч бичнэ
--                                     (өөрийн өгөгдөл), grantee-ийн шинэ мөр
--                                     нь хүлээгдэж буй эсвэл цуцлагдсан байх
--                                     ёстой — идэвхтэй grant үүсгэж чадахгүй.
--
-- Grantee цуцлах (Revoke) нь зөвшөөрөгдсөн мөрийг `revoked_at`-тай болгодог
-- тул хэвээр ажиллана. Цуцлагдсан мөр ActiveGrants-д хэзээ ч орохгүй тул
-- grantee түүн дээр юу ч бичсэн хоосон.
--
-- Wide хэлбэр (00037-ийн `app.allowed_tenants`) энд зориудаар байхгүй:
-- код бүр `$1`-ээр идэвхтэй байгууллагаа нэрлэдэг тул өргөн унших нь ямар ч
-- дэлгэцэнд хэрэггүй, харин хэн нэгний өгөгдлийг хуваалцах гэрээ бол нэг
-- байгууллагын шийдвэр — ах дүү байгууллага уншиж, цуцлах учиргүй.
-- policy_shape_test.go-д шалтгаантай нь бичсэн.
--
-- DELETE олгогдоогүй хэвээр (00046). Консол энэ хүснэгтэд эрхгүй; session-гүй
-- зам (ActiveGrants) 00115-ийн `platform_path`-аар уншина — хөндөхгүй.

-- +goose Up
DROP POLICY IF EXISTS tenant_isolation ON workspace.report_grants;
CREATE POLICY tenant_isolation ON workspace.report_grants FOR SELECT TO gerege_nexus_tenant
    USING (
        grantor_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
        OR grantee_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
    );

DROP POLICY IF EXISTS report_grant_request ON workspace.report_grants;
CREATE POLICY report_grant_request ON workspace.report_grants FOR INSERT TO gerege_nexus_tenant
    WITH CHECK (
        grantee_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
        AND accepted_at IS NULL AND accepted_by IS NULL AND revoked_at IS NULL
    );

DROP POLICY IF EXISTS report_grant_answer ON workspace.report_grants;
CREATE POLICY report_grant_answer ON workspace.report_grants FOR UPDATE TO gerege_nexus_tenant
    USING (
        grantor_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
        OR grantee_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
    )
    WITH CHECK (
        grantor_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
        OR (grantee_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
            AND (accepted_at IS NULL OR revoked_at IS NOT NULL))
    );

-- +goose Down
DROP POLICY IF EXISTS report_grant_answer ON workspace.report_grants;
DROP POLICY IF EXISTS report_grant_request ON workspace.report_grants;
DROP POLICY IF EXISTS tenant_isolation ON workspace.report_grants;
CREATE POLICY tenant_isolation ON workspace.report_grants TO gerege_nexus_tenant
    USING (
        grantor_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
        OR grantee_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
    )
    WITH CHECK (
        grantee_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
        OR grantor_tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
    );
