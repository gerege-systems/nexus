-- Аудитын мөр засагдсан, устгагдсаныг нотлох ул мөр.
--
-- 00101 нь UPDATE-ыг trigger-ээр хаасан ч DELETE нээлттэй үлдсэн бөгөөд мөрүүд
-- хоорондоо холбоогүй байсан: хүснэгтэд эрхтэй хэн нэгэн (login role, эсвэл
-- trigger-ийг тойрсон superuser) мөрийг устгах, засахад юу ч үлдэхгүй.
--
-- Хоёр хэсэг:
--
-- 1. DELETE-ыг хаана. Нэг л үл хамаарах тохиолдол: мөрийн байгууллага
--    registry.tenants-аас аль хэдийн устсан — өөрөөр хэлбэл
--    `tenant_id … ON DELETE CASCADE`-ийн устгал. RI cascade нь эцэг мөрийг
--    устгасны дараа ажилладаг тул trigger эцэг мөрийг олохгүй; шууд
--    `DELETE FROM workspace.audit_events` бол эцэг мөр амьд байгаа тул
--    татгалзана. Байгууллагагүй (tenant_id IS NULL) мөрийг устгах зам байхгүй.
--    Хадгалалтын цэвэрлэгээ (retention sweep) өнөөдөр байхгүй; хэрэгтэй болбол
--    энэ trigger-ийг ухамсартайгаар өргөтгөх ёстой, тойрох биш.
--
-- 2. Хэш гинж, байгууллага тус бүрд тусдаа (NULL tenant = платформын гинж).
--    BEFORE INSERT trigger нь SECURITY DEFINER: advisory lock-ийн дор тухайн
--    гинжний сүүлийн мөрийг олж, chain_seq = өмнөх + 1,
--    prev_hash = өмнөх hash, created_at = clock_timestamp(),
--    hash = sha256(prev_hash || каноник мөр) гэж тавина. Каноник мөр нь DB
--    дотор jsonb_build_array(...)::text-ээр угсрагдана — jsonb-г Go-д хэшлэхгүй
--    (Postgres түлхүүрийн дараалал, зайг хэвшүүлдэг).
--
--    Яагаад Go-оос дуудах функц биш trigger вэ: INSERT-ийн гурван зам
--    (audit.Record, access/recovery.go, operator/impersonation.go) ба ирээдүйн
--    бүх зам автоматаар гинжинд орно, мөн INSERT нь дуудагчийн ролиор хэвээр
--    явах тул tenant_isolation / person_isolation / operator_write-ийн
--    WITH CHECK өөрчлөгдөхгүй — SECURITY DEFINER функц INSERT хийсэн бол тэр
--    шалгалтыг функц дотор дахин бичих шаардлагатай байсан.
--
--    Гинж байгууллага тус бүрд: нэг байгууллагын аудит нөгөөгийнхийг lock-оор
--    хүлээлгэхгүй, нэг байгууллагын өмнөх hash нөгөөд ил гарахгүй.
--
--    Одоо байгаа мөрүүд: chain_seq/hash NULL хэвээр, гинж нь энэ миграцын
--    дараах эхний мөрөөс эхэлнэ (prev_hash NULL). Хуучин мөрүүдийг ухраан
--    хэшлэх нь тэдгээрийг «нотлогдсон» мэт харагдуулах байсан — тэдгээрийн
--    бүрэн бүтэн байдлыг энэ миграц мэдэхгүй.
--
--    Илрүүлэх зүйл: засагдсан мөр (hash таарахгүй), дундаас устгагдсан мөр
--    (seq цоорхой эсвэл prev_hash таарахгүй). Илрүүлэхгүй зүйл: гинжний
--    сүүлээс устгасан мөр ба бүх гинжийг дахин тооцоолсон superuser — тэдгээрт
--    сүүлийн hash-ийг гадна (лог, snapshot) хадгалах хэрэгтэй.
--
--    Шалгах: SELECT * FROM workspace.audit_chain_verify('<tenant uuid>');
--    (NULL = платформын гинж). Мөр буцаахгүй бол гинж бүтэн.
--
-- Түгжээ: хүснэгт том (прод дээр сая сая мөр). Шинэ багана бүгд NULL тул
-- CHECK-үүд `NOT VALID` — бүх хүснэгтийг ACCESS EXCLUSIVE дор шалгахгүй, шинэ
-- мөрүүдэд л хэрэгжинэ. Гинжийн сүүлийг олох unique индекс 00119-д
-- `CONCURRENTLY`-оор үүснэ (goose NO TRANSACTION). Хоёр миграцын хооронд
-- trigger зөв хэвээр: дараалал нь advisory lock-оос, индексээс биш; сүүлийг
-- олох нь idx_audit_events_tenant_time-аар удаан л болно.
--
-- Функцүүд `SET row_security = off`: эзэмшигч superuser бол юу ч
-- өөрчлөхгүй; эзэмшигч RLS-ийг тойрдоггүй бол сүүлийн мөрийг чимээгүй
-- «олдсонгүй» гэж уншиж гинжийг таслахын оронд алдаа өгнө.

-- +goose Up

ALTER TABLE workspace.audit_events ADD COLUMN IF NOT EXISTS chain_seq BIGINT;
ALTER TABLE workspace.audit_events ADD COLUMN IF NOT EXISTS prev_hash BYTEA;
ALTER TABLE workspace.audit_events ADD COLUMN IF NOT EXISTS hash BYTEA;

-- +goose StatementBegin
DO $constraints$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                    WHERE conrelid = 'workspace.audit_events'::regclass
                      AND conname = 'audit_events_hash_is_sha256') THEN
        ALTER TABLE workspace.audit_events ADD CONSTRAINT audit_events_hash_is_sha256
            CHECK (hash IS NULL OR octet_length(hash) = 32) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                    WHERE conrelid = 'workspace.audit_events'::regclass
                      AND conname = 'audit_events_prev_hash_is_sha256') THEN
        ALTER TABLE workspace.audit_events ADD CONSTRAINT audit_events_prev_hash_is_sha256
            CHECK (prev_hash IS NULL OR octet_length(prev_hash) = 32) NOT VALID;
    END IF;
END
$constraints$;
-- +goose StatementEnd

-- Гинжийн сүүлийг олох unique индекс: 00119 (CONCURRENTLY).

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION workspace.audit_event_digest(
    p_prev bytea, p_id uuid, p_tenant uuid, p_user varchar, p_action varchar,
    p_resource varchar, p_details jsonb, p_created timestamptz, p_seq bigint)
RETURNS bytea
LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $fn$
    SELECT sha256(coalesce(p_prev, '\x'::bytea) || convert_to(jsonb_build_array(
        p_id::text, p_tenant::text, p_user, p_action, p_resource, p_details,
        to_char(p_created AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        p_seq::text)::text, 'UTF8'))
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION workspace.audit_events_chain() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off AS $fn$
DECLARE
    last_seq  bigint;
    last_hash bytea;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(
        'workspace.audit_events:' || coalesce(NEW.tenant_id::text, 'platform'), 0));

    IF NEW.tenant_id IS NULL THEN
        SELECT chain_seq, hash INTO last_seq, last_hash
          FROM workspace.audit_events
         WHERE tenant_id IS NULL AND chain_seq IS NOT NULL
         ORDER BY chain_seq DESC LIMIT 1;
    ELSE
        SELECT chain_seq, hash INTO last_seq, last_hash
          FROM workspace.audit_events
         WHERE tenant_id = NEW.tenant_id AND chain_seq IS NOT NULL
         ORDER BY chain_seq DESC LIMIT 1;
    END IF;

    NEW.chain_seq  := coalesce(last_seq, 0) + 1;
    NEW.prev_hash  := last_hash;
    NEW.created_at := clock_timestamp();
    NEW.hash := workspace.audit_event_digest(NEW.prev_hash, NEW.id, NEW.tenant_id, NEW.user_id,
        NEW.action, NEW.resource, NEW.details, NEW.created_at, NEW.chain_seq);
    RETURN NEW;
END;
$fn$;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS audit_events_chain ON workspace.audit_events;
CREATE TRIGGER audit_events_chain
    BEFORE INSERT ON workspace.audit_events
    FOR EACH ROW EXECUTE FUNCTION workspace.audit_events_chain();

-- Байгууллага устсан эсэхийг дуудагчийн эрхээр биш шалгана: тенант роль
-- registry.tenants-ийн мөрийг RLS-ээр харахгүй бол «устсан» гэж уншиж
-- аудитын мөрийг устгуулах байсан.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION workspace.audit_events_tenant_exists(p_tenant uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off AS $fn$
    SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE id = p_tenant)
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION workspace.audit_events_tenant_exists(uuid) FROM PUBLIC;
-- Trigger нь дуудагчийн эрхээр ажилладаг тул байгууллага устгаж чадах бүх
-- роль (ON DELETE CASCADE-ийг өдөөгч) функцийг дуудах эрхтэй байх ёстой.
GRANT EXECUTE ON FUNCTION workspace.audit_events_tenant_exists(uuid)
    TO gerege_nexus_tenant, gerege_nexus_operator, gerege_nexus_api;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION workspace.audit_events_is_append_only() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' AND OLD.tenant_id IS NOT NULL
       AND NOT workspace.audit_events_tenant_exists(OLD.tenant_id) THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'audit_events is append-only: % is not allowed', TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql SET search_path = pg_catalog, public;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS audit_events_append_only ON workspace.audit_events;
CREATE TRIGGER audit_events_append_only
    BEFORE UPDATE OR DELETE ON workspace.audit_events
    FOR EACH ROW EXECUTE FUNCTION workspace.audit_events_is_append_only();

-- Эхний эвдэрсэн мөрийг буцаана; хоосон бол гинж бүтэн.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION workspace.audit_chain_verify(p_tenant uuid)
RETURNS TABLE (event_id uuid, chain_seq bigint, reason varchar(40))
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off AS $fn$
DECLARE
    r         record;
    want_seq  bigint := 1;
    want_prev bytea  := NULL;
BEGIN
    FOR r IN
        SELECT a.id, a.tenant_id, a.user_id, a.action, a.resource, a.details,
               a.created_at, a.chain_seq AS seq, a.prev_hash, a.hash
          FROM workspace.audit_events a
         WHERE a.tenant_id IS NOT DISTINCT FROM p_tenant AND a.chain_seq IS NOT NULL
         ORDER BY a.chain_seq
    LOOP
        IF r.seq <> want_seq THEN
            event_id := r.id; chain_seq := r.seq; reason := 'sequence gap';
            RETURN NEXT; RETURN;
        END IF;
        IF r.prev_hash IS DISTINCT FROM want_prev THEN
            event_id := r.id; chain_seq := r.seq; reason := 'previous hash mismatch';
            RETURN NEXT; RETURN;
        END IF;
        IF r.hash IS DISTINCT FROM workspace.audit_event_digest(r.prev_hash, r.id, r.tenant_id,
               r.user_id, r.action, r.resource, r.details, r.created_at, r.seq) THEN
            event_id := r.id; chain_seq := r.seq; reason := 'hash mismatch';
            RETURN NEXT; RETURN;
        END IF;
        want_seq  := r.seq + 1;
        want_prev := r.hash;
    END LOOP;
END;
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION workspace.audit_event_digest(bytea, uuid, uuid, varchar, varchar, varchar, jsonb, timestamptz, bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION workspace.audit_events_chain() FROM PUBLIC;
REVOKE ALL ON FUNCTION workspace.audit_chain_verify(uuid) FROM PUBLIC;
-- Консол гинжийг шалгаж чадна; тенант роль бусдын (платформын) гинжийг харах ёсгүй.
GRANT EXECUTE ON FUNCTION workspace.audit_chain_verify(uuid) TO gerege_nexus_operator;

-- +goose Down

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION workspace.audit_events_is_append_only() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_events is append-only: % is not allowed', TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql SET search_path = pg_catalog, public;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS audit_events_append_only ON workspace.audit_events;
CREATE TRIGGER audit_events_append_only
    BEFORE UPDATE ON workspace.audit_events
    FOR EACH ROW EXECUTE FUNCTION workspace.audit_events_is_append_only();

DROP FUNCTION IF EXISTS workspace.audit_chain_verify(uuid);
DROP FUNCTION IF EXISTS workspace.audit_events_tenant_exists(uuid);
DROP TRIGGER IF EXISTS audit_events_chain ON workspace.audit_events;
DROP FUNCTION IF EXISTS workspace.audit_events_chain();
DROP FUNCTION IF EXISTS workspace.audit_event_digest(bytea, uuid, uuid, varchar, varchar, varchar, jsonb, timestamptz, bigint);
-- idx_audit_events_chain нь 00119-ийн Down-д устна.
DROP INDEX IF EXISTS workspace.idx_audit_events_chain;
ALTER TABLE workspace.audit_events DROP CONSTRAINT IF EXISTS audit_events_prev_hash_is_sha256;
ALTER TABLE workspace.audit_events DROP CONSTRAINT IF EXISTS audit_events_hash_is_sha256;
ALTER TABLE workspace.audit_events DROP COLUMN IF EXISTS hash;
ALTER TABLE workspace.audit_events DROP COLUMN IF EXISTS prev_hash;
ALTER TABLE workspace.audit_events DROP COLUMN IF EXISTS chain_seq;
