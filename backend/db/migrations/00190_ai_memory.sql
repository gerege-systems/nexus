-- The assistant's memory of a workspace (internal/workspace/ai/memory): what happened in
-- it — activity per day and person, signed documents, files saved to a connected Drive or
-- Dropbox — rebuilt by a periodic job from the records themselves, never on the request
-- path. Each workspace reads only its own rows; the model reads them only when the
-- workspace answers through its own Token Hub (docs/systems/AI.md).

-- +goose Up
CREATE TABLE workspace.ai_memory (
    id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID          NOT NULL REFERENCES registry.tenants (id) ON DELETE CASCADE,
    kind        VARCHAR(32)   NOT NULL,
    ref         VARCHAR(200)  NOT NULL,
    title       VARCHAR(255)  NOT NULL,
    content     VARCHAR(20000) NOT NULL,
    occurred_at TIMESTAMPTZ   NOT NULL,
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, kind, ref)
);
CREATE INDEX idx_ai_memory_tenant_occurred ON workspace.ai_memory (tenant_id, occurred_at DESC);

ALTER TABLE workspace.ai_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace.ai_memory FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON workspace.ai_memory TO gerege_nexus_tenant
    USING (tenant_id = ANY (COALESCE(NULLIF(current_setting('app.allowed_tenants', true), '')::uuid[],
                                     ARRAY[NULLIF(current_setting('app.current_tenant', true), '')::uuid])))
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);
CREATE POLICY platform_path ON workspace.ai_memory TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT ON workspace.ai_memory TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON workspace.ai_memory TO gerege_nexus_api;

-- +goose Down
DROP TABLE workspace.ai_memory;
