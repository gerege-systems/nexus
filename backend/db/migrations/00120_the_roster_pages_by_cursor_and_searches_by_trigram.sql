-- The operator console's people roster, without a full scan per keystroke.
--
-- internal/operator/people searches registry.users with ILIKE '%x%' on email
-- and name and pages by created_at. A leading wildcard cannot use a btree, so
-- every search read the whole table; the page order had no index at all.
--
--   * pg_trgm GIN indexes serve ILIKE '%x%' as it is written, so the help desk
--     keeps substring search rather than being narrowed to prefixes. pg_trgm is
--     a trusted contrib extension (PostgreSQL 13+) and the migrate service runs
--     as the database owner, which may create it.
--   * (created_at DESC, id DESC) is the keyset the roster now pages by.
--
-- The signing app's lists (esign_documents, esign_signature_logs,
-- esign_batches) already have (tenant_id, created_at DESC) indexes from 00010,
-- so they need nothing here.
--
-- CONCURRENTLY, so building them does not block sign-ups; that needs NO
-- TRANSACTION. An interrupted build leaves an INVALID index that IF NOT EXISTS
-- skips: drop it concurrently and migrate again.
--
-- Down leaves the extension installed: something else may have come to rely on
-- it, and an unused extension costs nothing.

-- +goose NO TRANSACTION

-- +goose Up
-- No WITH SCHEMA: a deployment that already has pg_trgm, in whatever schema,
-- keeps it, and a new one gets it in the first schema of the search path. The
-- operator class is then named unqualified and resolved through the search
-- path the migrate connection has — the guard below says so plainly, instead
-- of an "operator class does not exist" halfway through, when the extension
-- lives somewhere that path does not reach.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- +goose StatementBegin
DO $trgm$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_opclass
                    WHERE opcname = 'gin_trgm_ops' AND pg_opclass_is_visible(oid)) THEN
        RAISE EXCEPTION 'pg_trgm is installed in schema %, which is not on the search path (%)',
            (SELECT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
              WHERE e.extname = 'pg_trgm'),
            current_setting('search_path')
            USING HINT = 'Add that schema to the migrate role''s search_path, or ALTER EXTENSION pg_trgm SET SCHEMA public, then migrate again.';
    END IF;
END
$trgm$;
-- +goose StatementEnd

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_created_id
    ON registry.users (created_at DESC, id DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email_trgm
    ON registry.users USING gin (email gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_name_trgm
    ON registry.users USING gin (name gin_trgm_ops);

-- +goose Down
DROP INDEX CONCURRENTLY IF EXISTS registry.idx_users_name_trgm;
DROP INDEX CONCURRENTLY IF EXISTS registry.idx_users_email_trgm;
DROP INDEX CONCURRENTLY IF EXISTS registry.idx_users_created_id;
