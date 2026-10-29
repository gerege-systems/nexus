-- +goose Up

-- Консол апп-уудаас бүрдэнэ.
--
-- Байгууллагын апп `app_installations`-д (tenant_id NOT NULL) суудаг. Операторын
-- консолын апп нь байгууллагад биш платформд суудаг тул өөрийн хүснэгттэй, ба
-- operator schema-д: operator plane workspace-ийн хүснэгтэд бичдэггүй
-- (internal/planes_test.go). Хэн суулгасныг operator_audit хэлнэ — энд
-- давхардуулахгүй. Цөмийн built-in апп-ууд (профайл, платформ, байгууллагууд,
-- ops) энд мөргүй: тэд үргэлж суусан, устгагддаггүй.
CREATE TABLE operator.console_apps (
    app_id            VARCHAR(128) PRIMARY KEY,
    installed_version VARCHAR(32)  NOT NULL,
    enabled           BOOLEAN      NOT NULL DEFAULT TRUE,
    installed_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON operator.console_apps TO gerege_nexus_operator;

-- +goose Down
DROP TABLE IF EXISTS operator.console_apps;
