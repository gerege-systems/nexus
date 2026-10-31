-- «Демо хүсэлт»: the platform's own test service for the request model
-- (docs/REQUESTS.md), switched on by DEMO_REQUESTS (internal/workspace/demo).
--
-- One row is one request between a citizen (user_id) and an organisation
-- (tenant_id), in either direction: 'to_org' is what a citizen asked of the
-- organisation — a certificate, an appointment, a complaint — and 'to_person'
-- what the organisation asked of the citizen. Each side reads its rows: the
-- organisation those of the workspace it acts in, the citizen their own.

-- +goose Up
CREATE TABLE workspace.demo_requests (
    id         UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id  UUID          NOT NULL REFERENCES registry.tenants (id) ON DELETE CASCADE,
    user_id    UUID          NOT NULL REFERENCES registry.users (id) ON DELETE CASCADE,
    direction  VARCHAR(16)   NOT NULL CHECK (direction IN ('to_org', 'to_person')),
    kind       VARCHAR(32)   NOT NULL,
    body       VARCHAR(1000) NOT NULL DEFAULT '',
    status     VARCHAR(16)   NOT NULL DEFAULT 'PENDING'
               CHECK (status IN ('PENDING', 'IN_PROGRESS', 'ACCEPTED', 'DECLINED', 'DONE', 'CANCELLED')),
    answer     VARCHAR(1000) NOT NULL DEFAULT '',
    -- Both parties by name, kept on the row: neither side may read the other's records.
    person_name VARCHAR(255) NOT NULL DEFAULT '',
    org_name    VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_demo_requests_tenant_id ON workspace.demo_requests (tenant_id);
CREATE INDEX idx_demo_requests_user_id ON workspace.demo_requests (user_id);

ALTER TABLE workspace.demo_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace.demo_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY parties ON workspace.demo_requests TO gerege_nexus_tenant
    USING (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
           OR user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
                OR user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON workspace.demo_requests TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE ON workspace.demo_requests TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON workspace.demo_requests TO gerege_nexus_api;

-- +goose Down
DROP TABLE workspace.demo_requests;
