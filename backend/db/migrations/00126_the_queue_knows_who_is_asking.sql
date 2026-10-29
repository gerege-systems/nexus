-- Байгууллагын хүсэлтийн дараалал гаднаас асуусан хүний нэр, и-мэйлийг харна.
--
-- `access.PendingJoinRequests` нь `workspace.join_requests`-ийг
-- `registry.users`-тэй JOIN хийдэг. 00102-ийн `person_isolation` бодлого
-- tenant role-д хүнийг зөвхөн (а) өөрөө, (б) харагдах гишүүнчлэлтэй бол
-- харуулдаг. Хүсэлт гаргасан хүн бараг үргэлж ГАДНЫХ — тэр байгууллагад гишүүн
-- биш, тиймээс (б)-д орохгүй. JOIN нь түүний мөрийг чимээгүй хаяж, дараалал
-- хоосон харагдана: админ хэн ч асуугаагүй гэж ойлгоно. Тест дээр ил гараагүй
-- нь fixture-ууд асуугчийг хаа нэгтээ гишүүн болгодог байсантай холбоотой (#36
-- тестийн тайлбарыг үз).
--
--
-- ЯАГААД ФУНКЦ, БОДЛОГО БИШ.
--
-- `registry.users` дээр «энэ байгууллагад PENDING хүсэлттэй хүн» гэсэн нэмэлт
-- SELECT бодлого тавьбал тэр хүний МӨР БҮХЭЛДЭЭ (`password_hash`, түгжээ,
-- бусад багана) байгууллагын ЯМАР Ч уясан session-д — энгийн гишүүн, модулийн
-- түүхий pool — харагдана, мөн `users`-ийг уншдаг бүх query-д нэмэгдэнэ.
-- Функц бол нарийн:
--
--   * зөвхөн `id`, `name`, `email` буцаана;
--   * зөвхөн `p_tenant` байгууллагад PENDING хүсэлттэй хүмүүсийг;
--   * уясан session-д `p_tenant` нь `app.current_tenant` байх ёстой — өргөн
--     `app.allowed_tenants` биш. Хэд хэдэн байгууллагыг асаасан хүн ч гэсэн
--     зөвхөн өөрийн ажиллаж буй байгууллагын асуугчдыг харна (#36-ийн Go
--     талын заалттай ижил шалтгаан).
--
-- Уясан эсэхийг 00124-ийн адил `role` GUC-аас таньна: dbguard уясан холболтод
-- `set_config('role', 'gerege_nexus_tenant')` хийдэг, платформын зам `'none'`.
-- Платформын зам `platform_path` бодлогоор (00115) `users`-ийг аль хэдийн
-- бүхэлд нь уншдаг тул функц түүнд аргументаа итгэнэ — хязгаарлах нь юу ч
-- хаахгүй.
--
-- ЭРХИЙГ SQL ШАЛГАХГҮЙ. Дарааллыг харах эрх нь `join_requests.manage` эсвэл
-- админ — `auth.RequirePermission` Go талд шалгана. Түүнийг энд давтах нь
-- хоёр дахь, салж болох хариулт болно (админ туг, эрхийн кэш). Үлдэх ялгаа:
-- тухайн байгууллагын энгийн гишүүн (эсвэл түүний модуль) асуугчдын нэр,
-- и-мэйлийг функцээр уншиж чадна. Тэр нь `join_requests`-ийн мөрийг (user_id,
-- мессеж) 00037-ээс хойш аль хэдийн уншдаг; нэмэгдэх нь нэр ба и-мэйл, өөр
-- байгууллагын хэн нь ч биш.
--
-- `STABLE`: query дотор нэг удаа үнэлэгдэнэ.
--
-- ХОЙШ НИЙЦТЭЙ. Шинэ функц нэмнэ, юу ч өөрчлөхгүй. Хуучин binary түүнийг
-- дууддаггүй — хуучин JOIN-оороо (гадны асуугчгүй) ажилласаар байна.

-- +goose Up

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.join_request_askers(p_tenant UUID)
RETURNS TABLE (id UUID, name VARCHAR, email VARCHAR)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_tenant IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid THEN
        RAISE EXCEPTION 'join_request_askers: a session reads only the queue of the organisation it acts in'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    RETURN QUERY
    SELECT u.id, u.name::varchar, u.email::varchar
      FROM registry.users u
     WHERE EXISTS (SELECT 1 FROM workspace.join_requests j
                    WHERE j.tenant_id = p_tenant
                      AND j.user_id = u.id
                      AND j.status = 'PENDING');
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.join_request_askers(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.join_request_askers(UUID) TO gerege_nexus_tenant;

-- API-ийн нэвтрэх роль (00115) NOINHERIT тул tenant role-ийн эрхийг
-- өвлөхгүй; платформын зам дээр дуудахад өөрийн эрх хэрэгтэй. Роль байхгүй
-- суулгацад алгасна (00116-ийн хэлбэр).
-- +goose StatementBegin
DO $api$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
        GRANT EXECUTE ON FUNCTION registry.join_request_askers(UUID) TO gerege_nexus_api;
    END IF;
END
$api$;
-- +goose StatementEnd

-- +goose Down

DROP FUNCTION IF EXISTS registry.join_request_askers(UUID);
