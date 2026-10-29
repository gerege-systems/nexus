-- Консол хоёр суурь апптай боллоо: Платформ (профайл, байгууллагууд орсон) ба
-- Тохиргоо (App Store орсон). Үйл ажиллагаа (Ops) нь App Store-оос суулгадаг
-- цөмийн апп боллоо (internal/operator/apps/builtin.go).
--
-- Ажиллаж байгаа консол Ops-оо алдахгүй: 00110-ийн суусан мөр хэвээр үлдэнэ.
-- Шинэ суулгацад operator_accounts хоосон (эхний оператор /setup-аар migration
-- дууссаны дараа үүсдэг) — тэнд 00110-ийн seed-ийг буцааж, Ops-ыг суулгаагүй
-- эхлүүлнэ. Профайл ба Байгууллагуудын мөр (00110, 00121) юу ч шийдэхгүй тул
-- арилгана.

-- +goose Up
DELETE FROM operator.console_apps
 WHERE app_id = 'nexus.console.ops'
   AND NOT EXISTS (SELECT 1 FROM operator.operator_accounts);

DELETE FROM operator.console_apps
 WHERE app_id IN ('nexus.console.profile', 'nexus.console.tenants', 'nexus.console.platform');

-- +goose Down
INSERT INTO operator.console_apps (app_id, installed_version)
VALUES ('nexus.console.profile', 'core'),
       ('nexus.console.platform', 'core'),
       ('nexus.console.tenants', 'core')
ON CONFLICT (app_id) DO NOTHING;
