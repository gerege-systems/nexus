-- Ажилтны PIN-ээр нээсэн session аль кассных болохоо нэрлэнэ.
--
-- Касс (workspace.devices) идэвхгүй болоход (хулгайд алдсан, эвдэрсэн, дэлгүүр
-- хаагдсан) тэр кассан дээр PIN-ээр нээгдсэн session-ууд амьд үлддэг байв:
-- session нь `auth_method = 'staff-pin'` гэдгээс өөр юу ч хадгалдаггүй тул аль
-- кассных болох нь мэдэгдэхгүй. Одоо `staff-pin:<device id>` гэж бичигдэх тул
-- devices.HandleUpdateDeviceStatus тэр кассны session-уудыг хаана.
--
-- uuid нь 36 тэмдэгт, угтвартайгаа 46 — 32-оос урт. VARCHAR-ийн уртыг
-- нэмэгдүүлэх нь хүснэгтийг дахин бичдэггүй (зөвхөн каталог).
--
-- Down: `staff-pin:%` мөрүүдийг `staff-pin` болгоод багтаана.

-- +goose Up
ALTER TABLE workspace.sessions ALTER COLUMN auth_method TYPE varchar(64);

-- +goose Down
UPDATE workspace.sessions SET auth_method = 'staff-pin' WHERE auth_method LIKE 'staff-pin:%';
ALTER TABLE workspace.sessions ALTER COLUMN auth_method TYPE varchar(32);
