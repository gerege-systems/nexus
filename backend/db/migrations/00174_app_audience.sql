-- Who may use an app: the console keeps an app to some organisations and people.
--
-- An app with no row is open to everyone this deployment offers it to, which is
-- what every app was before this table. A row closes the app to every
-- organisation not in tenant_ids and every person not in user_ids: the store
-- does not offer it, install and enable refuse it, the gate closes it and the
-- menu leaves it out (internal/workspace/appinstall/audience.go). Installations
-- and data stay; opening the app again brings them back as they were.
--
-- It sits beside registry.tenant_app_access, the per-organisation list, and both
-- have to allow an app.

-- +goose Up
CREATE TABLE registry.app_audience (
    app_id     VARCHAR(128) PRIMARY KEY,
    tenant_ids UUID[]       NOT NULL DEFAULT '{}',
    user_ids   UUID[]       NOT NULL DEFAULT '{}',
    updated_by UUID,
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- The stores and the gate read it as the tenant role (an organisation's or a
-- person's request) and on the platform path; the console reads and writes it.
GRANT SELECT ON registry.app_audience TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.app_audience TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.app_audience TO gerege_nexus_operator;

-- +goose Down
DROP TABLE registry.app_audience;
