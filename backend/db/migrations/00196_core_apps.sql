-- The apps the console made core: every organisation's and every person's home's
-- as if each had installed it, and nobody's to switch off or remove.
--
-- The same thing platform.Options.CoreApps says in code, said by an operator
-- instead (PUT /catalog/audience/{id} with core): the sweeps that install the
-- code's core apps read this table too (internal/workspace/appinstall/core.go).
-- A core app is open to everyone, so making one core drops its audience row.
-- Taking an app off the list leaves its installations where they are.

-- +goose Up
CREATE TABLE registry.core_apps (
    app_id   VARCHAR(128) PRIMARY KEY,
    added_by UUID,
    added_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- The sweeps read it on the platform path; the console decides it.
GRANT SELECT ON registry.core_apps TO gerege_nexus_api;
GRANT SELECT, INSERT, DELETE ON registry.core_apps TO gerege_nexus_operator;

-- +goose Down
DROP TABLE registry.core_apps;
