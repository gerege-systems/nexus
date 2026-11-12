-- Хоёр definer функцийн хамгаалалт, нэг файлд. Хүснэгт, багана, constraint, policy, өгөгдөл өөрчлөгдөхгүй:
-- зөвхөн CREATE FUNCTION, ALTER FUNCTION … OWNER, GRANT / REVOKE.
--
--   1. Консолын «агуулахаас асуух» (`internal/console/dwh/ask.go`). Загварын бичсэн SQL өмнө нь API-ийн
--      login role-ийн сесс дотор `SET LOCAL ROLE gerege_nexus_dwh_reader`-ийн ард ажилладаг байв. `role` бол
--      энгийн GUC тул SELECT дотроос ч буцааж болох байсан — тэгвэл асуулга login role-ийн гишүүн бүх
--      role-ийн эрхээр агуулахаас гадуур уншина. Одоо асуулга `dwh.ask` дотор ажиллана: SECURITY DEFINER,
--      эзэмшигч нь `gerege_nexus_dwh_reader` (NOLOGIN, NOINHERIT, ямар ч role-ийн гишүүн биш; `dwh`-д USAGE ба
--      таван хүснэгтэд SELECT — өөр юу ч үгүй). Security-definer функц дотор PostgreSQL `role` /
--      `session_authorization`-ийг солихыг хориглодог тул асуулга эзэмшигчийнхөө эрхээс гарах арга байхгүй.
--      Функц өөрөө: зөвхөн read-only транзакцид, 0 < statement_timeout ≤ 5 сек үед ажиллана; асуулгыг
--      ямар нэг SQL-д наалгүй яг өгсөн хэвээр нь нэг cursor-оор нээж (хоёр дахь statement боломжгүй),
--      мөрийг давталтаар FETCH хийж тоолон ≤ 200-г json массиваар буцаана — хязгаар SQL текстэд биш тул
--      асуулга хаалт хааж түүнээс гарч чадахгүй. Дуудах эрх зөвхөн консолын role-д (`gerege_nexus_operator`).
--   2. Гэрийн «Баримтын сан» (`internal/workspace/signing/signed_list.go`). Гэрт хүн өөрийн бүх ажлын орчинд
--      зурсан гарын үсгээ харах ёстой, гэхдээ гэрийн сесс гэрт холбогдсон tenant role-оор ажилладаг ба
--      `workspace.esign_sign_sessions` дээр түүнд зөвхөн `tenant_isolation` бий — өөр байгууллагад зурсан нь
--      харагдахгүй, тайлбар бичигдэхгүй байв. Policy нэмбэл (хүн өөрийн мөрийг бүх байгууллагаас) tenant
--      role-оор ажилладаг БҮХ кодын замд, бүх баганаар (эх PDF ч) нээгдэнэ; тиймээс policy биш, сесстэй
--      холбогдсон гурван definer функц (00124/00208-ийн хэв маяг):
--        - `home_signed_library(хэн)` — сангийн жагсаалтын баганууд л (эх PDF, гарын үсэгтэй PDF-гүй);
--        - `home_signed_pdf(хэн, session)` — нэг гарын үсэгтэй PDF ба файлын нэр;
--        - `set_home_signed_note(хэн, session, тайлбар)` — зөвхөн `note` багана.
--      Гурвуулаа зөвхөн `signer_user_id = хэн`, дууссан (`completed`, гарын үсэгтэй PDF-тэй) мөр. Сесстэй
--      холбогдсон tenant role-оор дуудахад (`role` нь 'none' биш) `хэн` нь `app.current_user`, үйлдэж буй
--      ажлын орчин (`app.current_tenant`) нь тэр хүний өөрийн гэр (`kind = 'personal'`, `owner_user_id`) байх
--      ёстой — эс бөгөөс 42501: байгууллагын сесс, өөр хүний гэр энэ замыг ашиглахгүй. Дуудах эрх зөвхөн
--      `gerege_nexus_tenant`-д. Байгууллагын сан хуучнаараа (`tenant_isolation`).
--
-- Амьд сан дээр: шинэ функц үүсч каталогийн ACL-ийн мөр өөрчлөгдөнө — хүснэгт түгжигдэхгүй, мөр уншигдахгүй.
-- `ALTER FUNCTION … OWNER` нь migrate-ийн role superuser (`postgres`) байхыг шаардана (`dwh`-д reader-т CREATE
-- өгөхгүйн тулд). Superuser биш бол migration унахгүй: `dwh.ask` migrate-ийн role-ийнх үлдэж хэнд ч EXECUTE
-- өгөгдөхгүй (NOTICE), «агуулахаас асуух» superuser эзэмшигчийг солих хүртэл унтарна. Rolling deploy-ийн үед хуучин binary `SET LOCAL ROLE gerege_nexus_dwh_reader`-ээ хэвээр
-- хэрэглэнэ: тэр role, түүний гишүүнчлэл, эрх өөрчлөгдөөгүй.

-- +goose Up
-- +goose StatementBegin
-- 1. The warehouse question. The model's text is untrusted: it runs here, as this function's owner, and
-- a role change inside it is refused by PostgreSQL (security-definer context), not filtered by us.
CREATE FUNCTION dwh.ask(p_query text, p_max_rows integer) RETURNS json
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, dwh, pg_temp
    AS $$
DECLARE
    v_cursor     refcursor;
    v_row        record;
    v_rows       json[] := '{}';
    v_cap        integer := least(greatest(coalesce(p_max_rows, 0), 0), 200);
    v_count      integer := 0;
    v_timeout_ms bigint;
BEGIN
    -- A read-only transaction cannot be made read-write once a query has run, so the model's SQL cannot
    -- lift this either.
    IF current_setting('transaction_read_only') <> 'on' THEN
        RAISE EXCEPTION 'dwh.ask runs only in a read-only transaction'
            USING ERRCODE = 'invalid_transaction_state';
    END IF;
    -- The caller's statement timer is what bounds the query; it starts with the statement, so it is the
    -- caller's SET LOCAL that counts, and it is checked rather than trusted.
    SELECT s.setting::bigint INTO v_timeout_ms FROM pg_catalog.pg_settings s WHERE s.name = 'statement_timeout';
    IF v_timeout_ms IS NULL OR v_timeout_ms = 0 OR v_timeout_ms > 5000 THEN
        RAISE EXCEPTION 'dwh.ask runs only under a statement_timeout of at most 5s'
            USING ERRCODE = 'invalid_transaction_state';
    END IF;
    -- The query exactly as given, in one cursor: a string holding two statements cannot be opened as one,
    -- and nothing is pasted around it, so there is no wrapper for it to close. The cap is the loop's count,
    -- not SQL text: whatever the query says, no more than v_cap rows are fetched.
    OPEN v_cursor FOR EXECUTE p_query;
    WHILE v_count < v_cap LOOP
        FETCH v_cursor INTO v_row;
        EXIT WHEN NOT FOUND;
        v_rows := array_append(v_rows, row_to_json(v_row));
        v_count := v_count + 1;
    END LOOP;
    CLOSE v_cursor;
    RETURN array_to_json(v_rows);
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- The reader owns it, so the query has the reader's privileges and nothing else. PUBLIC and the login role
-- lose EXECUTE (the login role runs with role 'none' and is a member of every runtime role); the console's
-- handler, which dbguard binds to gerege_nexus_operator, is the one caller.
--
-- Giving it to the reader takes a superuser, or a migrator that may SET ROLE to the reader while the reader
-- has CREATE on dwh (which it is never given). A migrator that may not is not stopped here — every later
-- migration would be stuck behind this one — but nobody gets EXECUTE either: a definer function owned by
-- the migrator would run the model's SQL with the migrator's privileges. The question stays off until a
-- superuser finishes it (docs/systems/DWH.md).
DO $ask_owner$
BEGIN
    REVOKE ALL ON FUNCTION dwh.ask(text, integer) FROM PUBLIC, gerege_nexus_api;
    IF (SELECT r.rolsuper FROM pg_catalog.pg_roles r WHERE r.rolname = current_user)
       OR (pg_catalog.pg_has_role(current_user, 'gerege_nexus_dwh_reader', 'SET')
           AND pg_catalog.has_schema_privilege('gerege_nexus_dwh_reader', 'dwh', 'CREATE')) THEN
        ALTER FUNCTION dwh.ask(text, integer) OWNER TO gerege_nexus_dwh_reader;
        GRANT EXECUTE ON FUNCTION dwh.ask(text, integer) TO gerege_nexus_operator;
    ELSE
        RAISE NOTICE 'dwh.ask is left to its migrator with no EXECUTE for anyone: asking the warehouse stays off until a superuser runs ALTER FUNCTION dwh.ask(text, integer) OWNER TO gerege_nexus_dwh_reader; GRANT EXECUTE ON FUNCTION dwh.ask(text, integer) TO gerege_nexus_operator;';
    END IF;
END
$ask_owner$;
-- +goose StatementEnd

-- +goose StatementBegin
-- 2. A home's library. Is this session p_user standing in their own home? True on the platform path
-- (role 'none'), as the other session-bound functions are; nobody is granted it, the three below call it.
CREATE FUNCTION workspace.stands_in_own_home(p_user uuid) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path = pg_catalog, pg_temp
    AS $$
    SELECT coalesce(current_setting('role', true), 'none') = 'none'
        OR (p_user IS NOT NULL
            AND p_user = NULLIF(current_setting('app.current_user', true), '')::uuid
            AND EXISTS (SELECT 1 FROM registry.tenants t
                         WHERE t.id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
                           AND t.kind = 'personal' AND t.owner_user_id = p_user))
$$;

-- The person's finished signatures from every workspace, with the columns the library shows and no PDF.
CREATE FUNCTION workspace.home_signed_library(p_user uuid)
    RETURNS TABLE (session_id text, file_name text, signed_at timestamptz, signer_name text,
                   certificate_level text, on_behalf_of text, workspace_name text, note text, verify_url text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
#variable_conflict use_column
BEGIN
    IF NOT workspace.stands_in_own_home(p_user) THEN
        RAISE EXCEPTION 'home_signed_library: a session reads only its own person''s library, from their own home'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY
    SELECT s.id::text, s.file_name::text, COALESCE(s.completed_at, s.created_at),
           COALESCE(s.signer_name, '')::text, COALESCE(s.certificate_level, '')::text,
           COALESCE(s.on_behalf_of_name, '')::text, t.name::text, s.note::text, s.verify_url::text
      FROM workspace.esign_sign_sessions s
      JOIN registry.tenants t ON t.id = s.tenant_id
     WHERE s.signer_user_id = p_user AND s.state = 'completed' AND s.signed_pdf IS NOT NULL
     ORDER BY s.completed_at DESC NULLS LAST
     LIMIT 500;
END
$$;

-- One of them: the signed PDF and its file name.
CREATE FUNCTION workspace.home_signed_pdf(p_user uuid, p_session text)
    RETURNS TABLE (signed_pdf bytea, file_name text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
#variable_conflict use_column
BEGIN
    IF NOT workspace.stands_in_own_home(p_user) THEN
        RAISE EXCEPTION 'home_signed_pdf: a session reads only its own person''s library, from their own home'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY
    SELECT s.signed_pdf, s.file_name::text
      FROM workspace.esign_sign_sessions s
     WHERE s.id = p_session::bpchar AND s.signer_user_id = p_user
       AND s.state = 'completed' AND s.signed_pdf IS NOT NULL;
END
$$;

-- The library's description of one of them: the note column and nothing else. True when it was theirs.
CREATE FUNCTION workspace.set_home_signed_note(p_user uuid, p_session text, p_note text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    v_changed integer;
BEGIN
    IF NOT workspace.stands_in_own_home(p_user) THEN
        RAISE EXCEPTION 'set_home_signed_note: a session writes only its own person''s library, from their own home'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    UPDATE workspace.esign_sign_sessions s SET note = p_note
     WHERE s.id = p_session::bpchar AND s.signer_user_id = p_user
       AND s.state = 'completed' AND s.signed_pdf IS NOT NULL;
    GET DIAGNOSTICS v_changed = ROW_COUNT;
    RETURN v_changed = 1;
END
$$;
-- +goose StatementEnd

-- From PUBLIC and from gerege_nexus_api: 00169's ALTER DEFAULT PRIVILEGES gives that login role EXECUTE on
-- every new workspace function, and it runs with role 'none', which the session check lets through.
REVOKE ALL ON FUNCTION workspace.stands_in_own_home(uuid) FROM PUBLIC, gerege_nexus_api;
REVOKE ALL ON FUNCTION workspace.home_signed_library(uuid), workspace.home_signed_pdf(uuid, text),
    workspace.set_home_signed_note(uuid, text, text) FROM PUBLIC, gerege_nexus_api;
-- Only the role that calls them: the library's handlers, which dbguard binds to gerege_nexus_tenant.
GRANT EXECUTE ON FUNCTION workspace.home_signed_library(uuid), workspace.home_signed_pdf(uuid, text),
    workspace.set_home_signed_note(uuid, text, text) TO gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION workspace.set_home_signed_note(uuid, text, text);
DROP FUNCTION workspace.home_signed_pdf(uuid, text);
DROP FUNCTION workspace.home_signed_library(uuid);
DROP FUNCTION workspace.stands_in_own_home(uuid);
DROP FUNCTION dwh.ask(text, integer);
