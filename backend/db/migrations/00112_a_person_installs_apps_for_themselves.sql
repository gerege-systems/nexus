-- Хүн өөрийн хувийн App Store-оос апп суулгана.
--
-- Гурван түвшний App Store-ийн гуравдугаарх нь: console (платформын оператор),
-- workspace (байгууллага, `workspace.app_installations`), одоо person (хүн
-- өөрөө). Байгууллагын хийдэг суулгацаас ялгаа нь нэг: түлхүүр нь
-- `tenant_id` биш, `user_id` — иргэн байгууллагад орох, гараас нь орох бүрт
-- өөрийн суулгасан хувийн апп хамт нь явна.
--
-- `workspace` схемд байгаа ч `tenant_id` баганагүй: энэ хүснэгт 00102/00111-ийн
-- `person_isolation` хэлбэрийг дагана — `user_id = app.current_user`, өөрөөр
-- хэлбэл dbguard-ийн холбосон `app.current_user`-аар шүүнэ, тенант огт
-- оролцохгүй. Тиймээс байгууллагатай хэрэглэгч ч, байгууллагагүй (хувийн)
-- хэрэглэгч ч адилхан ажиллана: аль ч тохиолдолд dbguard нь ролийг
-- `gerege_nexus_tenant`, `app.current_user`-ийг нэхэлт бүрт тавьдаг тул.

-- +goose Up
CREATE TABLE workspace.person_app_installations (
    user_id UUID NOT NULL,
    app_id VARCHAR(128) NOT NULL,
    installed_version VARCHAR(32) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, app_id)
);

ALTER TABLE workspace.person_app_installations ENABLE ROW LEVEL SECURITY;

CREATE POLICY person_isolation ON workspace.person_app_installations TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON workspace.person_app_installations TO gerege_nexus_tenant;

-- +goose Down
DROP TABLE IF EXISTS workspace.person_app_installations;
