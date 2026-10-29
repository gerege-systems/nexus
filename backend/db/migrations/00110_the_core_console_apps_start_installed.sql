-- +goose Up

-- Цөмийн апп (Платформ, Байгууллагууд, Ops) одооноос суулгаж/хасаж болдог, ба
-- каталогт биш өөрөө цөмөөс санал болдог: internal/operator/apps.Core.
-- Одоо байгаа консол алдахгүйн тулд гурвыг нь суусан төлөвтэй seed хийнэ.
-- installed_version нь "core" — платформын хувилбараар (config.PlatformVersion)
-- солигдоно, консол ажиллаж эхлэхээс өмнө биш ажиллаж байх үед л.
INSERT INTO operator.console_apps (app_id, installed_version)
VALUES ('nexus.console.platform', 'core'),
       ('nexus.console.tenants', 'core'),
       ('nexus.console.ops', 'core')
ON CONFLICT (app_id) DO NOTHING;

-- +goose Down
DELETE FROM operator.console_apps
 WHERE app_id IN ('nexus.console.platform', 'nexus.console.tenants', 'nexus.console.ops');
