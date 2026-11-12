-- Үйлчилгээний хүртээл: байгууллага өөрийн үйлчилгээ бүрийг хэнд нээхээ сонгоно.
--
--   * `staff` (анхдагч, мөр байхгүй): зөвхөн өөрийн ажилтан — өнөөгийнх шиг, өөрийн «Үйлчилгээ»-нд.
--   * `partners`: идэвхтэй түншүүд (00200) — тэдний «Үйлчилгээ»-ний «Бусад байгууллагын үйлчилгээ»-нд.
--   * `public`: платформын бүх хүн, байгууллага.
--
-- Үйлчилгээ нь байгууллагын суулгасан аппын цэсний мөр (`place: "services"` эсвэл `request`); түүний нэр,
-- тайлбарыг тохируулах үед хадгална (`title`, `description`), гадныхан аппын манифестийг уншихгүй.
-- Гадны хүн, байгууллага үйлчилгээг «Хүсэлт илгээх»-ээр ашиглана: `registry.request_service` нь
-- хүртээлийг шалгаад `person_items`-д (`code = 'service_request'`) бичнэ — үйлчлэгчийн «Ирсэн хүсэлт»,
-- хүсэгчийн «Илгээсэн»-д гарна; `decide` нь `registry.decide_service_request` руу.
-- Хүртээлийг өгөгдлийн сан шалгана (жагсаалт ба хүсэлт хоёуланд): card нуух нь хамгаалалт биш.

-- +goose Up
CREATE TABLE registry.service_audience (
    tenant_id   UUID          NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    app_id      VARCHAR(200)  NOT NULL,
    menu_id     VARCHAR(200)  NOT NULL,
    audience    VARCHAR(8)    NOT NULL CHECK (audience IN ('partners', 'public')),
    title       VARCHAR(200)  NOT NULL CHECK (length(btrim(title)) > 0),
    description VARCHAR(1000) NOT NULL DEFAULT '',
    updated_by  UUID          REFERENCES registry.users(id) ON DELETE SET NULL,
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, app_id, menu_id)
);
CREATE INDEX idx_service_audience_public ON registry.service_audience (audience, tenant_id);
CREATE INDEX idx_service_audience_updated_by ON registry.service_audience (updated_by);

-- +goose StatementBegin
-- Сессийн хэрэглэгч p_tenant-ийн нэрээр хүсэлт шийдэх үү: сессийн tenant бөгөөд идэвхтэй гишүүн,
-- admin эсвэл `join_requests.manage` (байгууллагын «Ирсэн хүсэлт»-ийг уншдаг хүн).
CREATE FUNCTION registry.decides_requests(p_tenant uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT p_tenant = NULLIF(current_setting('app.current_tenant', true), '')::uuid
       AND EXISTS (
        SELECT 1 FROM workspace.memberships m
         WHERE m.tenant_id = p_tenant AND m.active
           AND m.user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
           AND (EXISTS (SELECT 1 FROM workspace.membership_roles mr JOIN workspace.roles r ON r.id = mr.role_id
                         WHERE mr.membership_id = m.id AND r.tenant_id = m.tenant_id AND r.code = 'admin' AND r.active)
                OR EXISTS (SELECT 1 FROM workspace.membership_roles mr
                             JOIN workspace.role_permissions rp ON rp.role_id = mr.role_id
                             JOIN registry.permissions pm ON pm.id = rp.permission_id
                             JOIN workspace.roles r ON r.id = mr.role_id AND r.tenant_id = m.tenant_id AND r.active
                            WHERE mr.membership_id = m.id AND pm.code = 'join_requests.manage')))
$$;

-- Сессийн ажлын орчин энэ үйлчилгээг харж, ашиглаж болох уу (өөрийнх биш, гадны үйлчилгээ).
CREATE FUNCTION registry.may_use_service(p_tenant uuid, p_audience text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT p_tenant IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid
       AND EXISTS (SELECT 1 FROM registry.tenants t
                    WHERE t.id = p_tenant AND t.kind = 'organisation' AND t.suspended_at IS NULL
                      AND t.deletion_scheduled_at IS NULL AND NOT t.sandbox)
       AND (p_audience = 'public'
            OR (p_audience = 'partners'
                AND registry.are_partners(p_tenant, NULLIF(current_setting('app.current_tenant', true), '')::uuid)))
$$;

-- Бусад байгууллагын, сессийн ажлын орчинд нээлттэй үйлчилгээ.
CREATE FUNCTION registry.offered_services()
    RETURNS TABLE (tenant_id uuid, tenant_name text, app_id text, menu_id text, audience text, title text, description text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT s.tenant_id, t.name::text, s.app_id::text, s.menu_id::text, s.audience::text, s.title::text, s.description::text
      FROM registry.service_audience s
      JOIN registry.tenants t ON t.id = s.tenant_id
     WHERE registry.may_use_service(s.tenant_id, s.audience)
     ORDER BY t.name, s.title
     LIMIT 500
$$;

-- Гадны үйлчилгээнд хүсэлт илгээх. Хүртээлийг шалгаад хүсэгчийн хуулбарыг бичнэ.
CREATE FUNCTION registry.request_service(p_tenant uuid, p_app text, p_menu text, p_note text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me   uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    s    registry.service_audience;
    id   uuid := gen_random_uuid();
    note text := btrim(coalesce(p_note, ''));
BEGIN
    IF me IS NULL THEN
        RAISE EXCEPTION 'request_service: signed in only' USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO s FROM registry.service_audience
     WHERE tenant_id = p_tenant AND app_id = p_app AND menu_id = p_menu;
    IF s.tenant_id IS NULL OR NOT registry.may_use_service(s.tenant_id, s.audience) THEN
        RAISE EXCEPTION 'request_service: no such service for you' USING ERRCODE = 'no_data_found';
    END IF;
    -- ponytail: two requests racing at 19 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.person_items
         WHERE user_id = me AND code = 'service_request' AND opened_at > now() - interval '1 hour') >= 20 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;
    INSERT INTO registry.person_items (id, user_id, provider_tenant_id, source_app, source_ref, code, status, answer, decide)
    VALUES (id, me, p_tenant, 'io.gerege.nexus.core', id::text, 'service_request', 'PENDING',
            left(s.title || CASE WHEN note <> '' THEN ' — ' || note ELSE '' END, 2000),
            '/api/v1/offerings/requests/' || id || '/decide');
    RETURN id;
END
$$;

-- Үйлчлэгч хүсэлтийг шийднэ («Ирсэн хүсэлт»-ийн Зөвшөөрөх / Татгалзах). Хүсэгчийг буцаана (мэдэгдэлд).
CREATE FUNCTION registry.decide_service_request(p_id uuid, p_status text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    i registry.person_items;
BEGIN
    IF p_status NOT IN ('ACCEPTED', 'DECLINED') THEN
        RAISE EXCEPTION 'decide_service_request: ACCEPTED or DECLINED' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    SELECT * INTO i FROM registry.person_items WHERE id = p_id AND code = 'service_request' FOR UPDATE;
    IF i.id IS NULL OR NOT registry.decides_requests(i.provider_tenant_id) THEN
        RAISE EXCEPTION 'decide_service_request: no such request here' USING ERRCODE = 'no_data_found';
    END IF;
    IF i.status <> 'PENDING' THEN
        RAISE EXCEPTION 'decide_service_request: already decided' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.person_items SET status = p_status, updated_at = now() WHERE id = p_id;
    RETURN i.user_id;
END
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.decides_requests(uuid), registry.may_use_service(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.offered_services(), registry.request_service(uuid, text, text, text),
    registry.decide_service_request(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.offered_services(), registry.request_service(uuid, text, text, text),
    registry.decide_service_request(uuid, text) TO gerege_nexus_api, gerege_nexus_tenant;

-- Байгууллага өөрийн мөрүүдээ уншиж, бичнэ (Go талд RequireAdmin); бусдынхыг зөвхөн offered_services-ээр.
ALTER TABLE registry.service_audience ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.service_audience FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON registry.service_audience TO gerege_nexus_tenant
    USING (tenant_id = ANY (COALESCE(NULLIF(current_setting('app.allowed_tenants', true), '')::uuid[],
                                     ARRAY[NULLIF(current_setting('app.current_tenant', true), '')::uuid])))
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);
CREATE POLICY platform_path ON registry.service_audience TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.service_audience TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DELETE FROM registry.person_items WHERE code = 'service_request';
DROP FUNCTION registry.decide_service_request(uuid, text);
DROP FUNCTION registry.request_service(uuid, text, text, text);
DROP FUNCTION registry.offered_services();
DROP TABLE registry.service_audience;
DROP FUNCTION registry.may_use_service(uuid, text);
DROP FUNCTION registry.decides_requests(uuid);
