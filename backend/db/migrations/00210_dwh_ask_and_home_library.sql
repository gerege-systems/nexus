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
--      subquery болгон нэг cursor-оор (хоёр дахь statement боломжгүй) ажиллуулж ≤ 200 мөрийг json массиваар
--      буцаана. Дуудах эрх зөвхөн консолын role-д (`gerege_nexus_operator`).
--
-- Амьд сан дээр: шинэ функц үүсч каталогийн ACL-ийн мөр өөрчлөгдөнө — хүснэгт түгжигдэхгүй, мөр уншигдахгүй.
-- `ALTER FUNCTION … OWNER` нь migrate-ийн role superuser (`postgres`) байхыг шаардана (`dwh`-д reader-т CREATE
-- өгөхгүйн тулд). Rolling deploy-ийн үед хуучин binary `SET LOCAL ROLE gerege_nexus_dwh_reader`-ээ хэвээр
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
    v_rows       json;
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
    -- One cursor: FOR … IN EXECUTE opens exactly one statement and refuses a string holding two. The query
    -- as a subquery: a data-modifying WITH is an error there, not a statement.
    FOR v_rows IN EXECUTE format(
        'SELECT COALESCE(json_agg(answer), ''[]''::json) FROM (SELECT * FROM (%s) AS q LIMIT %s) AS answer',
        p_query, least(greatest(coalesce(p_max_rows, 0), 0), 200))
    LOOP
        RETURN v_rows;
    END LOOP;
    RETURN '[]'::json;
END
$$;
-- +goose StatementEnd

-- The reader owns it, so the query has the reader's privileges and nothing else. PUBLIC and the login role
-- lose EXECUTE (the login role runs with role 'none' and is a member of every runtime role); the console's
-- handler, which dbguard binds to gerege_nexus_operator, is the one caller.
ALTER FUNCTION dwh.ask(text, integer) OWNER TO gerege_nexus_dwh_reader;
REVOKE ALL ON FUNCTION dwh.ask(text, integer) FROM PUBLIC, gerege_nexus_api;
GRANT EXECUTE ON FUNCTION dwh.ask(text, integer) TO gerege_nexus_operator;

-- +goose Down
DROP FUNCTION dwh.ask(text, integer);
