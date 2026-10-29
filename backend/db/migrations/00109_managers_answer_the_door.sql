-- +goose Up
-- Элсэх хүсэлтийг шийдэх нь эрх болов, админы туг биш.
--
-- /admin/access/join-requests хоёулаа RequireAdmin-ы ард байсан. Хүнийг
-- оруулах нь роль засахтай адил бүтцийн шийдвэр биш — зөвшөөрөх нь зөвхөн
-- default role өгдөг — тул менежер ч шийдэх ёстой. Шинэ байгууллагад
-- seed_tenant_access_roles (00074) `%.manage` бүрийг менежерт өгдөг тул энд
-- зөвхөн одоо байгаа байгууллагуудын admin ба manager-т өгнө.
INSERT INTO registry.permissions (code, name, description)
VALUES ('join_requests.manage', 'Decide join requests',
        'Accept or decline people asking to join this organisation')
ON CONFLICT (code) DO NOTHING;

INSERT INTO workspace.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM workspace.roles r
  JOIN registry.tenants t ON t.id = r.tenant_id AND t.kind = 'organisation'
 CROSS JOIN registry.permissions p
 WHERE p.code = 'join_requests.manage' AND r.code IN ('admin', 'manager')
    ON CONFLICT DO NOTHING;

-- +goose Down
DELETE FROM registry.permissions WHERE code = 'join_requests.manage';
