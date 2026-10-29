-- Лавлахыг хэн ч уншина, харин эзэн нь л буцаан татна.
--
-- 00090 нь `registry.service_directory`-д ганц бодлого тавьсан:
-- `directory_is_public_but_owned`, `FOR ALL`, `USING (true)`, `WITH CHECK`
-- нь өөрийн муж. `WITH CHECK` нь зөвхөн шинээр бичигдэх мөрийг шалгадаг —
-- INSERT ба UPDATE-ийн дараах хэлбэрийг. DELETE-д `WITH CHECK` байхгүй, түүнд
-- `USING` л үйлчилнэ, `USING` нь `true`. Tenant role DELETE эрхтэй (00090) тул
-- А байгууллагын админ Б-гийн нийтэлсэн үйлчилгээг uuid-аар нь устгаж чадаж
-- байв: Go талын `WithdrawService` нь `tenant_id`-гүй `DELETE ... WHERE id = $1`
-- байсан бөгөөд 0 мөр устсан ч 200 буцаадаг байв.
--
-- Уншилт өргөн байх нь хүснэгтийн бүх учир (00090-ийн тайлбарыг үз), тиймээс
-- бодлогыг команд тус бүрээр нь хуваана:
--
--   directory_is_public                  SELECT — хэн ч, `USING (true)`
--   directory_is_published_by_its_owner  INSERT — зөвхөн өөрийн мужид
--   directory_is_renamed_by_its_owner    UPDATE — зөвхөн өөрийн мөр, өөрийн мужид
--   directory_is_withdrawn_by_its_owner  DELETE — зөвхөн өөрийн мөр
--
-- «Өөрийн муж» нь `app.current_tenant` — өргөн `app.allowed_tenants` БИШ.
-- Олон байгууллагад гишүүн хүн хамт харах горимд байхад ч үйлдэл нь нэг
-- байгууллагын нэрээр хийгддэг, эрх нь тэр нэг байгууллагад шалгагддаг.
--
-- UPDATE эрх өнөөдөр tenant role-д байхгүй. Бодлогыг нь тавьж байгаа нь
-- хуучин `FOR ALL` бодлого UPDATE-ийг бас хамардаг байсантай ижил хамрах
-- хүрээг хадгалахын тулд: хэн нэгэн маргааш UPDATE олговол тэр нь өөрийн
-- мөрөөр хязгаарлагдсан байна, `USING (true)` руу чимээгүй буцахгүй.
--
-- `platform_path` (00115, `gerege_nexus_api`) ба
-- `directory_is_public_to_the_console` (00090, оператор) хөндөгдөхгүй.
--
-- ХОЙШ НИЙЦТЭЙ. Нэг гүйлгээнд хуучин бодлого унаж шинэ нь тавигдана — хооронд
-- нь бодлогогүй агшин байхгүй. Хуучин binary-ийн INSERT/SELECT хэвээр ажиллана;
-- түүний tenant_id-гүй DELETE нь одоо зөвхөн өөрийн мөрийг устгана, өөр
-- байгууллагын мөрөнд 0 мөр — энэ бол засвар өөрөө.

-- +goose Up

DROP POLICY IF EXISTS directory_is_public_but_owned ON registry.service_directory;

DROP POLICY IF EXISTS directory_is_public ON registry.service_directory;
CREATE POLICY directory_is_public ON registry.service_directory
    FOR SELECT TO gerege_nexus_tenant
    USING (true);

DROP POLICY IF EXISTS directory_is_published_by_its_owner ON registry.service_directory;
CREATE POLICY directory_is_published_by_its_owner ON registry.service_directory
    FOR INSERT TO gerege_nexus_tenant
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);

DROP POLICY IF EXISTS directory_is_renamed_by_its_owner ON registry.service_directory;
CREATE POLICY directory_is_renamed_by_its_owner ON registry.service_directory
    FOR UPDATE TO gerege_nexus_tenant
    USING (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);

DROP POLICY IF EXISTS directory_is_withdrawn_by_its_owner ON registry.service_directory;
CREATE POLICY directory_is_withdrawn_by_its_owner ON registry.service_directory
    FOR DELETE TO gerege_nexus_tenant
    USING (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);

-- +goose Down

DROP POLICY IF EXISTS directory_is_withdrawn_by_its_owner ON registry.service_directory;
DROP POLICY IF EXISTS directory_is_renamed_by_its_owner ON registry.service_directory;
DROP POLICY IF EXISTS directory_is_published_by_its_owner ON registry.service_directory;
DROP POLICY IF EXISTS directory_is_public ON registry.service_directory;

DROP POLICY IF EXISTS directory_is_public_but_owned ON registry.service_directory;
CREATE POLICY directory_is_public_but_owned ON registry.service_directory TO gerege_nexus_tenant
    USING (true)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);
