-- SECURITY DEFINER функц бүр `pg_catalog`-оор эхэлж `pg_temp`-ээр төгсдөг
-- search_path-тай болно.
--
-- SECURITY DEFINER функц эзэмшигчийнхээ (миграцыг ажиллуулсан `postgres`)
-- эрхээр ажилладаг бөгөөд биед нь бичсэн schema-гүй нэр аль объект руу заахыг
-- `search_path` шийднэ. Тиймээс зам нь функцийн хамгаалалтын нэг хэсэг:
--
--   * `pg_temp` жагсаалтад бичигдээгүй бол PostgreSQL түүнийг хүснэгт,
--     харагдацын нэр хайхад ХАМГИЙН ЭХЭНД шалгадаг. Дуудагч
--     `CREATE TEMP TABLE devices (...)` хийгээд функцийг дуудвал schema-гүй
--     `devices` нь түүний түр хүснэгт рүү заана. Pool-ын холболт дахин
--     ашиглагддаг тул түр хүснэгт тэр холболтын дараагийн хүсэлтүүдэд ч үлдэнэ:
--     `authenticate_device` дурын token-д дуудагчийн сонгосон
--     төхөөрөмж/байгууллагыг буцааж болох байв. Модуль бүр tenant-д уясан
--     түүхий pool авдаг (`appinstall/module_platform.go`), TEMP эрх нь PUBLIC-д
--     анхдагчаар бий.
--   * `pg_catalog` бичигдээгүй бол PostgreSQL түүнийг далд эхэнд тавьдаг —
--     өнөөдөр аюулгүй. Эхэнд нь тодорхой бичих нь PostgreSQL-ийн баримт бичгийн
--     зөвлөмж, 00114/00116/00124-ийн хэлбэр, мөн доорх тестийн дүрэм.
--
-- 00124-ийн дараах байдал:
--
--   public.create_tenant_profile()          workspace, registry   бие нь schema-гүй
--   public.resolve_device_enrollment(text)  workspace, registry   бие нь schema-гүй
--   public.authenticate_device(text)        workspace, registry   бие нь schema-гүй
--   registry.oauth2_signing_keys_public()   pg_catalog, public    pg_temp-гүй
--   registry.eid_rp_pending_put/get         pg_catalog, public    pg_temp-гүй
--   registry.eid_flow_open/consume/reopen   pg_catalog, public    pg_temp-гүй
--   workspace.audit_events_chain()          pg_catalog, public    pg_temp-гүй
--   workspace.audit_events_tenant_exists()  pg_catalog, public    pg_temp-гүй
--   workspace.audit_chain_verify(uuid)      pg_catalog, public    pg_temp-гүй
--
-- `registry.request_to_join`, `registry.publish_person_item`-ийг 00124 аль
-- хэдийн засав — энд хөндөхгүй.
--
--
-- ХИЙСЭН НЬ.
--
--   * Эхний гурав: `CREATE OR REPLACE`. Гарын үсэг, буцаах төрөл, логик нь
--     00034/00039-ийнхтэй яг ижил; зөвхөн хүснэгтийн нэр schema-тай болж, зам нь
--     `pg_catalog, workspace, registry, pg_temp`. Хүснэгтүүд 00084-өөс хойш
--     `workspace`-д байдаг.
--   * Үлдсэн есөн функц биедээ schema аль хэдийн бичсэн тул
--     `ALTER FUNCTION ... SET search_path` — биеийг давтахгүй, `row_security = off`
--     зэрэг бусад тохиргоо хөндөгдөхгүй. Жагсаалтын `public` хэвээр, зөвхөн
--     төгсгөлд `pg_temp` нэмэгдэнэ.
--   * Эрх: `CREATE OR REPLACE` ба `ALTER FUNCTION` хоёулаа ACL-ийг хадгална
--     (tenant role-ийн 00079-ийн нэр солилтоор ирсэн эрх, 00115-ийн
--     `gerege_nexus_api`-ийн эрх). 00039-ийн `REVOKE ... FROM PUBLIC`-ийг
--     төхөөрөмжийн хоёр функц дээр давтана — өнөөдөр юу ч өөрчлөхгүй, харин энэ
--     файлыг уншсан хүнд санаа нь харагдана. `create_tenant_profile` бол
--     trigger функц: шууд дуудах боломжгүй тул эх нь PUBLIC-оос эрх аваагүй,
--     энд ч авахгүй.
--
-- ХОЙШ НИЙЦТЭЙ. Гарын үсэг, үр дүн өөрчлөгдөхгүй тул хуучин binary ижил
-- дуудлагаа хийж ижил хариу авна. Down нь өмнөх зам ба schema-гүй биеийг
-- сэргээнэ.

-- +goose Up

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.create_tenant_profile() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, workspace, registry, pg_temp AS $fn$
BEGIN
    INSERT INTO workspace.tenant_profiles (tenant_id, legal_name)
    VALUES (NEW.id, NEW.name)
    ON CONFLICT (tenant_id) DO NOTHING;
    RETURN NEW;
END
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.resolve_device_enrollment(p_code_hash TEXT)
RETURNS TABLE(id UUID, tenant_id UUID)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, workspace, registry, pg_temp AS $$
    SELECT e.id, e.tenant_id FROM workspace.device_enrollment_codes e
    WHERE e.code_hash=p_code_hash AND e.used_at IS NULL AND e.expires_at>NOW()
    FOR UPDATE
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.authenticate_device(p_token_hash TEXT)
RETURNS TABLE(id UUID, tenant_id UUID, name TEXT, platform TEXT, form_factor TEXT)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, workspace, registry, pg_temp AS $$
    UPDATE workspace.devices d SET last_seen_at=NOW(),updated_at=NOW()
    WHERE d.token_hash=p_token_hash AND d.status='ACTIVE'
    RETURNING d.id,d.tenant_id,d.name,d.platform,d.form_factor
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION public.resolve_device_enrollment(TEXT), public.authenticate_device(TEXT) FROM PUBLIC;

ALTER FUNCTION registry.oauth2_signing_keys_public() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION registry.eid_rp_pending_put(varchar, jsonb, timestamptz) SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION registry.eid_rp_pending_get(varchar) SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION registry.eid_flow_open(varchar, varchar, timestamptz) SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION registry.eid_flow_consume(varchar, varchar) SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION registry.eid_flow_reopen(varchar, varchar) SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION workspace.audit_events_chain() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION workspace.audit_events_tenant_exists(uuid) SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION workspace.audit_chain_verify(uuid) SET search_path = pg_catalog, public, pg_temp;

-- +goose Down

ALTER FUNCTION workspace.audit_chain_verify(uuid) SET search_path = pg_catalog, public;
ALTER FUNCTION workspace.audit_events_tenant_exists(uuid) SET search_path = pg_catalog, public;
ALTER FUNCTION workspace.audit_events_chain() SET search_path = pg_catalog, public;
ALTER FUNCTION registry.eid_flow_reopen(varchar, varchar) SET search_path = pg_catalog, public;
ALTER FUNCTION registry.eid_flow_consume(varchar, varchar) SET search_path = pg_catalog, public;
ALTER FUNCTION registry.eid_flow_open(varchar, varchar, timestamptz) SET search_path = pg_catalog, public;
ALTER FUNCTION registry.eid_rp_pending_get(varchar) SET search_path = pg_catalog, public;
ALTER FUNCTION registry.eid_rp_pending_put(varchar, jsonb, timestamptz) SET search_path = pg_catalog, public;
ALTER FUNCTION registry.oauth2_signing_keys_public() SET search_path = pg_catalog, public;

-- 00039-ийн бие, 00084-ийн зам.

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.authenticate_device(p_token_hash TEXT)
RETURNS TABLE(id UUID, tenant_id UUID, name TEXT, platform TEXT, form_factor TEXT)
LANGUAGE sql SECURITY DEFINER SET search_path = workspace, registry AS $$
    UPDATE devices d SET last_seen_at=NOW(),updated_at=NOW()
    WHERE d.token_hash=p_token_hash AND d.status='ACTIVE'
    RETURNING d.id,d.tenant_id,d.name,d.platform,d.form_factor
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.resolve_device_enrollment(p_code_hash TEXT)
RETURNS TABLE(id UUID, tenant_id UUID)
LANGUAGE sql SECURITY DEFINER SET search_path = workspace, registry AS $$
    SELECT e.id, e.tenant_id FROM device_enrollment_codes e
    WHERE e.code_hash=p_code_hash AND e.used_at IS NULL AND e.expires_at>NOW()
    FOR UPDATE
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.create_tenant_profile() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = workspace, registry AS $fn$
BEGIN
    INSERT INTO tenant_profiles (tenant_id, legal_name)
    VALUES (NEW.id, NEW.name)
    ON CONFLICT (tenant_id) DO NOTHING;
    RETURN NEW;
END
$fn$;
-- +goose StatementEnd
