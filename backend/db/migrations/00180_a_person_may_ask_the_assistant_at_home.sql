-- Хүн өөрийн гэртээ AI туслахтай ярина.
--
-- `/ai/chat` болон бусад AI зам `ai.read` эрх шаарддаг
-- (internal/workspace/ai/routes.go), гэвч энэ эрх registry.permissions-д хэзээ ч
-- бүртгэгдээгүй байв. Тиймээс зөвхөн админ (эрхийн шалгалтыг алгасдаг)
-- туслахтай ярьж чаддаг байсан. Хүний гэрт хүн админ биш тул «Work» нүүрний
-- даалгаврын талбар `forbidden: permission ai.read required` гэж буцаж байв.
--
--   * `ai.read` эрхийг бүртгэнэ.
--   * Одоо байгаа гэр бүрийн `user` үүрэгт олгоно. Шинэ гэр, шинэ байгууллага
--     үүсэхдээ `*.read` бүрийг авдаг (seed_tenant_access_roles) тул тэд
--     энэ эрхийг өөрөө авна.
--   * Одоо байгаа байгууллагын гишүүдэд олгохгүй: тэнд админ нь шийднэ.

-- +goose Up
INSERT INTO registry.permissions (code, name, description)
VALUES ('ai.read', 'Use the Assistant', 'Ask the AI assistant, by text or by voice, within the workspace''s AI quota')
ON CONFLICT (code) DO NOTHING;

INSERT INTO workspace.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM workspace.roles r
  JOIN registry.tenants t ON t.id = r.tenant_id AND t.kind = 'personal'
  JOIN registry.permissions p ON p.code = 'ai.read'
 WHERE r.code = 'user'
ON CONFLICT DO NOTHING;

-- +goose Down
DELETE FROM workspace.role_permissions
 WHERE permission_id = (SELECT id FROM registry.permissions WHERE code = 'ai.read');
DELETE FROM registry.permissions WHERE code = 'ai.read';
