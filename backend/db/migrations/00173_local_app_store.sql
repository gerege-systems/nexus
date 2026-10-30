-- The local App Store: the apps of the global catalogue this deployment offers.
--
-- The catalogue fetched from the registry is every app the registry serves to
-- every deployment. An operator now picks from it (POST /api/platform/v1/catalog/local),
-- and the organisation's and the console's stores offer only what was picked.
-- Apps compiled into the binary and the distribution's default apps need no row:
-- they ship with the deployment (internal/platform/catalog/local.go).
--
-- kind is the store the app belongs to: console, or organisation (workspace and
-- person surfaces). It is a label for the console's filter; the stores decide by
-- the manifest's surfaces, as before.
--
-- Nothing in use may disappear, so every app installed anywhere today is listed:
-- organisations' and persons' installations as organisation apps, the console's as
-- console apps. Only ids registry.apps knows are taken — the console's own core
-- apps have rows in console_apps but no catalogue entry, and need none.

-- +goose Up
CREATE TABLE registry.local_apps (
    app_id   VARCHAR(128) PRIMARY KEY REFERENCES registry.apps (id) ON DELETE CASCADE,
    kind     VARCHAR(16)  NOT NULL CHECK (kind IN ('console', 'organisation')),
    added_by UUID,
    added_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- The stores read it as the tenant role (an organisation's or a person's
-- request) and on the platform path; the console reads and writes it.
GRANT SELECT ON registry.local_apps TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.local_apps TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.local_apps TO gerege_nexus_operator;

-- An app installed on both sides is an organisation app, the rule Kind applies
-- to a manifest with both surfaces ('organisation' sorts after 'console').
INSERT INTO registry.local_apps (app_id, kind)
SELECT installed.app_id, max(installed.kind)
  FROM (SELECT app_id, 'organisation' AS kind FROM workspace.app_installations
        UNION SELECT app_id, 'organisation' FROM workspace.person_app_installations
        UNION SELECT app_id, 'console' FROM operator.console_apps) installed
  JOIN registry.apps a ON a.id = installed.app_id
 GROUP BY installed.app_id
ON CONFLICT (app_id) DO NOTHING;

-- +goose Down
DROP TABLE registry.local_apps;
