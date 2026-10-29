-- +goose Up

-- Профайл нь консолын built-in байхаа больж, бусад цөмийн апп шиг суулгаж/хасаж
-- болдог боллоо (internal/operator/apps.Core). Цорын ганц built-in нь App Store.
-- Одоо байгаа консол профайлаа алдахгүйн тулд суусан төлөвтэй seed хийнэ —
-- 00110 гурван цөмийн аппад хийсэнтэй адил: installed_version "core" нь
-- config.PlatformVersion гэж уншигдана.
INSERT INTO operator.console_apps (app_id, installed_version)
VALUES ('nexus.console.profile', 'core')
ON CONFLICT (app_id) DO NOTHING;

-- +goose Down
DELETE FROM operator.console_apps WHERE app_id = 'nexus.console.profile';
