-- Хаалга ба проекц дуудагчийн нэрлэсэн хүнд биш, session-д итгэнэ.
--
-- `registry.request_to_join` (00104) ба `registry.publish_person_item` (00093)
-- нь SECURITY DEFINER: RLS-ийг бүрэн тойрно, хамгаалалт нь зөвхөн функцийн
-- нарийн байдал. Хоёулаа `p_user_id`-г дуудагчаас авч, түүнд шууд итгэдэг
-- байв. Модуль бүр tenant-д уясан түүхий pool авдаг
-- (`appinstall/module_platform.go`), тиймээс модулийн код:
--
--   * дурын хүнийг `open` байгууллагад шууд гишүүн болгох,
--   * дурын иргэний жагсаалтад дурын байгууллагын нэрээр мөр бичих
--
-- боломжтой байв. RLS-ийн түлхүүр болсон session GUC-ууд (dbguard:
-- `app.current_user`, `app.current_tenant`) энд огт уншигддаггүй байв.
--
-- ЭНЭ НЬ ХОРЛОНТОЙ МОДУЛИЙГ ХААХГҮЙ. Түүхий pool-той код `RESET ROLE` эсвэл
-- `set_config('role', 'none')` хийж платформын зам руу гарч чадна (dbguard.go-ийн
-- LoginRole тайлбар) — энэ нь GUC-д суурилсан бодлого бүрт үнэн. Энэ миграц
-- хаах нь ердийн уясан session-ээс санамсаргүй, буруу хэрэглээгээр гарах зам.
--
--
-- ДҮРЭМ.
--
-- Функц дуудагч «уясан» эсэхийг `role` GUC-аас таньна: dbguard уясан холболт
-- бүрд `set_config('role', 'gerege_nexus_tenant')` хийдэг, платформын зам
-- `'none'` тавьдаг. SECURITY DEFINER нь `current_user`-ийг солидог ч `role`
-- тохиргоог солихгүй, тиймээс функц дотроос дуудагчийн уяа харагдана.
--
--   request_to_join      уясан бол `p_user_id` = `app.current_user`.
--                        Хүн зөвхөн өөрийнхөө нэрээр хүсэлт гаргана.
--
--   publish_person_item  уясан бол дараах хоёрын нэг:
--                        (а) `p_user_id` = `app.current_user` — хүн өөрийн
--                            жагсаалтад бичнэ (`person.Ask`: хүсэлтийн хуулбар,
--                            provider нь хүсэлт илгээсэн байгууллага);
--                        (б) `p_provider_tenant_id` нь `app.current_tenant`
--                            эсвэл NULL — байгууллага иргэнд өөрийн нэрээр
--                            (эсвэл хэний ч нэргүйгээр) бичнэ
--                            (`access.Decide`, модулийн `PersonFeed.Publish`).
--                        Мөн байгаа мөрийг (user, source_app, source_ref)
--                        өөр байгууллагын нэртэй бол дарж бичихгүй.
--
-- (б)-д `p_user_id`-г хязгаарлаагүй нь зориуд: иргэнд хүсэлтийнх нь явцыг
-- түүний жагсаалтад түлхэх нь PersonFeed-ийн бүх учир (pkg/nexus/personfeed.go),
-- иргэн тэр байгууллагад гишүүн биш. Хаагдсан зүйл нь «хэний нэрээр».
--
-- ПЛАТФОРМЫН ЗАМ ХЯЗГААРЛАГДАХГҮЙ. Go-гийн дуудагчдыг шалгасан: `person.Ask`
-- хүний эсвэл байгууллагын уяатай, `access.Decide` байгууллагын уяатай
-- ажиллана. Уяагүй дуудлага нь модулийн ардын ажил (контекстэд байгууллагагүй)
-- ба `migrate`/тестийн superuser. Платформын зам `platform_path` бодлогоор
-- (00115) хүснэгт бүрт `USING (true)` аль хэдийн эзэмшдэг — `person_items`-д
-- шууд бичиж чадна — тиймээс функцэд түүнийг хязгаарлах нь юу ч хаахгүй, харин
-- ардын ажлыг эвдэнэ.
--
-- `request_to_join`-ийн PUBLIC эрх. 00104 функцийг DROP + CREATE хийгээд
-- `REVOKE ... FROM PUBLIC`-г давтаагүй тул PUBLIC (оператор role орно) EXECUTE
-- эрхтэй үлдсэн байв. 00089-ийн «дүрэм 4: EXECUTE зөвхөн tenant role-д»-ийг
-- энд сэргээнэ. `gerege_nexus_api`-ийн 00115-ийн тодорхой эрх
-- `CREATE OR REPLACE`-д хадгалагдана.
--
-- `search_path` нь `pg_catalog, registry, workspace, pg_temp`: pg_catalog эхэнд,
-- pg_temp төгсгөлд — дуудагч түр объектоор операторыг далдлах замыг хаана. Бие
-- дэх нэр бүр аль хэдийн schema-тай.
--
-- ХОЙШ НИЙЦТЭЙ. Гарын үсэг (аргумент, буцаах төрөл) өөрчлөгдөхгүй, тиймээс
-- хуучин binary ижил дуудлагаа хийнэ; түүний дуудлага бүр дээрх (а)/(б)-д
-- багтдаг. Хуучин binary-ийн `access.Decide` өөр байгууллагын хүсэлт дээр
-- аль хэдийн RLS-ээр унадаг байсан тул шинэ татгалзал нэмэгдэхгүй.

-- +goose Up

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.request_to_join(
    p_user_id UUID,
    p_slug    TEXT,
    p_message TEXT
) RETURNS TABLE (request_id UUID, workspace_id UUID, workspace_name TEXT, joined BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
DECLARE
    target registry.tenants%ROWTYPE;
    found  UUID;
    admitted BOOLEAN := FALSE;
BEGIN
    -- A bound session asks for its own person and nobody else. The platform
    -- path ('none') is outside every policy already and is left as it was.
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'request_to_join: a session may only ask for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT * INTO target FROM registry.tenants
     WHERE slug = p_slug AND kind = 'organisation';
    IF target.id IS NULL THEN
        RAISE EXCEPTION 'request_to_join: no organisation with slug %', p_slug
            USING ERRCODE = 'no_data_found';
    END IF;
    IF target.suspended_at IS NOT NULL OR target.deletion_scheduled_at IS NOT NULL THEN
        RAISE EXCEPTION 'request_to_join: % is not accepting members', p_slug
            USING ERRCODE = 'object_not_in_prerequisite_state';
    END IF;
    IF EXISTS (SELECT 1 FROM workspace.memberships
                WHERE tenant_id = target.id AND user_id = p_user_id) THEN
        RAISE EXCEPTION 'request_to_join: already a member of %', p_slug
            USING ERRCODE = 'unique_violation';
    END IF;

    IF target.join_policy = 'open' THEN
        INSERT INTO workspace.memberships (tenant_id, user_id)
        VALUES (target.id, p_user_id);

        SELECT j.id INTO found FROM workspace.join_requests j
         WHERE j.tenant_id = target.id AND j.user_id = p_user_id AND j.status = 'PENDING';
        IF found IS NULL THEN
            INSERT INTO workspace.join_requests
                   (tenant_id, user_id, message, status, decided_at)
            VALUES (target.id, p_user_id, coalesce(left(p_message, 500), ''),
                    'ACCEPTED', NOW())
            RETURNING id INTO found;
        ELSE
            UPDATE workspace.join_requests
               SET status = 'ACCEPTED', decided_at = NOW()
             WHERE id = found;
        END IF;

        admitted := TRUE;
    ELSE
        SELECT j.id INTO found FROM workspace.join_requests j
         WHERE j.tenant_id = target.id AND j.user_id = p_user_id AND j.status = 'PENDING';
        IF found IS NULL THEN
            INSERT INTO workspace.join_requests (tenant_id, user_id, message)
            VALUES (target.id, p_user_id, coalesce(left(p_message, 500), ''))
            RETURNING id INTO found;
        END IF;
    END IF;

    RETURN QUERY SELECT found, target.id, target.name::text, admitted;
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.request_to_join(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.request_to_join(UUID, TEXT, TEXT) TO gerege_nexus_tenant;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.publish_person_item(
    p_user_id            UUID,
    p_provider_tenant_id UUID,
    p_source_app         TEXT,
    p_source_ref         TEXT,
    p_code               TEXT,
    p_status             TEXT,
    p_answer             TEXT
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
DECLARE
    session_bound  BOOLEAN := coalesce(current_setting('role', true), 'none') <> 'none';
    session_person UUID    := NULLIF(current_setting('app.current_user', true), '')::uuid;
    session_tenant UUID    := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    written        INTEGER;
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'publish_person_item: a person is required'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;
    IF coalesce(p_source_app, '') = '' OR coalesce(p_source_ref, '') = '' THEN
        RAISE EXCEPTION 'publish_person_item: source_app and source_ref are required'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;

    -- (a) a person writing their own list, or (b) an organisation writing in
    -- its own name or in nobody's. See the header for why (b) does not narrow
    -- the person.
    IF session_bound
       AND p_user_id IS DISTINCT FROM session_person
       AND NOT (session_tenant IS NOT NULL
                AND (p_provider_tenant_id IS NULL OR p_provider_tenant_id = session_tenant)) THEN
        RAISE EXCEPTION 'publish_person_item: a session publishes to its own person or in its own organisation''s name'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    INSERT INTO registry.person_items AS existing
        (user_id, provider_tenant_id, source_app, source_ref, code, status, answer)
    VALUES
        (p_user_id, p_provider_tenant_id, p_source_app, p_source_ref, p_code, p_status, coalesce(p_answer, ''))
    ON CONFLICT (user_id, source_app, source_ref) DO UPDATE
       SET code       = EXCLUDED.code,
           status     = EXCLUDED.status,
           answer     = EXCLUDED.answer,
           provider_tenant_id = EXCLUDED.provider_tenant_id,
           updated_at = NOW()
     -- An item another organisation already answers for is not rewritten
     -- under a second name. One nobody has picked up (NULL) may be.
     WHERE NOT session_bound
        OR existing.provider_tenant_id IS NULL
        OR existing.provider_tenant_id = EXCLUDED.provider_tenant_id;

    GET DIAGNOSTICS written = ROW_COUNT;
    IF written = 0 THEN
        RAISE EXCEPTION 'publish_person_item: that item belongs to another organisation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.publish_person_item(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.publish_person_item(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO gerege_nexus_tenant;

-- +goose Down

-- Биеийг 00104 ба 00093-ын хэлбэрт буцаана. `request_to_join`-ийн PUBLIC эрхийг
-- буцааж олгохгүй: тэр нь 00104-ийн DROP-ын санамсаргүй үр дагавар байсан,
-- шийдвэр биш, 00089 түүнийг хаасан.

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.request_to_join(
    p_user_id UUID,
    p_slug    TEXT,
    p_message TEXT
) RETURNS TABLE (request_id UUID, workspace_id UUID, workspace_name TEXT, joined BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = workspace, registry AS $fn$
DECLARE
    target registry.tenants%ROWTYPE;
    found  UUID;
    admitted BOOLEAN := FALSE;
BEGIN
    SELECT * INTO target FROM registry.tenants
     WHERE slug = p_slug AND kind = 'organisation';
    IF target.id IS NULL THEN
        RAISE EXCEPTION 'request_to_join: no organisation with slug %', p_slug
            USING ERRCODE = 'no_data_found';
    END IF;
    IF target.suspended_at IS NOT NULL OR target.deletion_scheduled_at IS NOT NULL THEN
        RAISE EXCEPTION 'request_to_join: % is not accepting members', p_slug
            USING ERRCODE = 'object_not_in_prerequisite_state';
    END IF;
    IF EXISTS (SELECT 1 FROM workspace.memberships
                WHERE tenant_id = target.id AND user_id = p_user_id) THEN
        RAISE EXCEPTION 'request_to_join: already a member of %', p_slug
            USING ERRCODE = 'unique_violation';
    END IF;

    IF target.join_policy = 'open' THEN
        INSERT INTO workspace.memberships (tenant_id, user_id)
        VALUES (target.id, p_user_id);

        SELECT j.id INTO found FROM workspace.join_requests j
         WHERE j.tenant_id = target.id AND j.user_id = p_user_id AND j.status = 'PENDING';
        IF found IS NULL THEN
            INSERT INTO workspace.join_requests
                   (tenant_id, user_id, message, status, decided_at)
            VALUES (target.id, p_user_id, coalesce(left(p_message, 500), ''),
                    'ACCEPTED', NOW())
            RETURNING id INTO found;
        ELSE
            UPDATE workspace.join_requests
               SET status = 'ACCEPTED', decided_at = NOW()
             WHERE id = found;
        END IF;

        admitted := TRUE;
    ELSE
        SELECT j.id INTO found FROM workspace.join_requests j
         WHERE j.tenant_id = target.id AND j.user_id = p_user_id AND j.status = 'PENDING';
        IF found IS NULL THEN
            INSERT INTO workspace.join_requests (tenant_id, user_id, message)
            VALUES (target.id, p_user_id, coalesce(left(p_message, 500), ''))
            RETURNING id INTO found;
        END IF;
    END IF;

    RETURN QUERY SELECT found, target.id, target.name::text, admitted;
END
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.publish_person_item(
    p_user_id            UUID,
    p_provider_tenant_id UUID,
    p_source_app         TEXT,
    p_source_ref         TEXT,
    p_code               TEXT,
    p_status             TEXT,
    p_answer             TEXT
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = registry, workspace AS $fn$
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'publish_person_item: a person is required'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;
    IF coalesce(p_source_app, '') = '' OR coalesce(p_source_ref, '') = '' THEN
        RAISE EXCEPTION 'publish_person_item: source_app and source_ref are required'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;

    INSERT INTO registry.person_items
        (user_id, provider_tenant_id, source_app, source_ref, code, status, answer)
    VALUES
        (p_user_id, p_provider_tenant_id, p_source_app, p_source_ref, p_code, p_status, coalesce(p_answer, ''))
    ON CONFLICT (user_id, source_app, source_ref) DO UPDATE
       SET code       = EXCLUDED.code,
           status     = EXCLUDED.status,
           answer     = EXCLUDED.answer,
           provider_tenant_id = EXCLUDED.provider_tenant_id,
           updated_at = NOW();
END
$fn$;
-- +goose StatementEnd
