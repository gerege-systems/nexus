-- Агуулахын ачаалагч `dwh.loads`-ийн мөрөө шинэчилж чадна.
--
-- internal/operator/dwh нь mart бүрийн дараа `INSERT … ON CONFLICT (mart) DO UPDATE`
-- хийдэг, 00166 нь login role-д SELECT, INSERT, DELETE л өгсөн. Тестүүд superuser-ээр
-- ажилладаг тул энэ нь харагдаагүй; `gerege_nexus_api`-аар нэвтэрдэг суулгац бүрт
-- (geregeapp.mn, 2026-10-29) ачаалалт бүр — mart, loads хоёр нэг транзакцид тул дөрвүүлээ —
-- «permission denied for table loads»-оор буцаагдаж, агуулах хоосон үлдсэн.
-- Зөвхөн loads: бусад mart-ыг ачаалагч DELETE + INSERT-ээр бүтнээр нь дахин бичдэг.

-- +goose Up
GRANT UPDATE ON dwh.loads TO gerege_nexus_api;

-- +goose Down
REVOKE UPDATE ON dwh.loads FROM gerege_nexus_api;
