-- Ажлын муж (байгууллага ба хувийн гэр) рүү шилжихэд нээгдэх апп. Анхны
-- суулгасан апп нь өөрөө болно; байгууллагад админ, гэрт эзэн нь сольдог.
-- Хоосон бол тухайн мужийн самбар нээгдэнэ.

-- +goose Up
ALTER TABLE registry.tenants ADD COLUMN landing_app VARCHAR(255);

-- Аль хэдийн апп суулгасан муж: хамгийн эхэнд суулгасан нь.
UPDATE registry.tenants t SET landing_app = (
    SELECT i.app_id FROM workspace.app_installations i
     WHERE i.tenant_id = t.id ORDER BY i.installed_at, i.app_id LIMIT 1)
 WHERE t.kind = 'organisation';
UPDATE registry.tenants t SET landing_app = (
    SELECT i.app_id FROM workspace.person_app_installations i
     WHERE i.user_id = t.owner_user_id ORDER BY i.installed_at, i.app_id LIMIT 1)
 WHERE t.kind = 'personal';

-- +goose Down
ALTER TABLE registry.tenants DROP COLUMN IF EXISTS landing_app;
