-- Нэвтрээгүй нийтийн route-д зориулсан зөвхөн уншдаг role: `gerege_nexus_public`.
--
-- Нийтийн route (/verify/:ref, паспортын шалгалт, нийтэд нээлттэй бүртгэл) нь
-- session-гүй тул dbguard түүнийг platform path-аар — login role
-- gerege_nexus_api-аар ажиллуулдаг. Тэр role RLS-тэй хүснэгт бүрийг
-- `platform_path` (USING true) бодлогоор бүхэлд нь уншиж, бичдэг. Өөрөөр
-- хэлбэл бүртгэлийн дугаараар нэг мөр харуулах ёстой handler-ийн нэг алдаа
-- (мартсан WHERE, буруу хүснэгт) бүх байгууллагын бүх мөрийг ил гаргана.
--
-- Энэ role юу ч эзэмшдэггүй, юу ч авдаггүй: хүснэгт, схем, sequence-ийн эрх
-- огт олгогдохгүй, RLS-ийн бодлого түүнд бичигдэхгүй. Модуль нийтэд гаргах
-- зүйлээ view хэлбэрээр тодорхойлж, SELECT-ийг тус view дээр өөрөө өгнө:
--
--     GRANT USAGE ON SCHEMA myapp TO gerege_nexus_public;
--     GRANT SELECT ON myapp.public_certificates TO gerege_nexus_public;
--
-- Код талд `nexus.PublicRead` нь READ ONLY транзакц нээж, энэ role руу
-- `SET LOCAL ROLE` хийнэ. Тиймээс бичих нь хоёр давхаргаар хаагдана: role-д
-- бичих эрх байхгүй, транзакц нь read-only (snapshot авсны дараа READ WRITE
-- болгох боломжгүй).
--
-- NOLOGIN: энэ role-оор холбогдох хүн байхгүй. gerege_nexus_api-д гишүүнчлэл
-- олгоно — dbguard-ын tenant/operator role-той адил SET ROLE хийхэд. Login role
-- аль хэдийн бүгдийг уншдаг тул түүнд энэ role-оос нэмэгдэх эрх үгүй.

-- +goose Up

-- +goose StatementBegin
DO $role$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_public') THEN
        CREATE ROLE gerege_nexus_public NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
    ELSE
        -- Кластерын өөр өгөгдлийн сан үүсгэсэн байж болно: шинж чанарыг заавал тохируулна.
        ALTER ROLE gerege_nexus_public NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
    END IF;
END
$role$;
-- +goose StatementEnd

GRANT gerege_nexus_public TO gerege_nexus_api;

-- +goose Down

-- Модулиудын энэ өгөгдлийн санд олгосон GRANT-уудыг цуцална (DROP OWNED нь
-- зөвхөн одоогийн өгөгдлийн санд үйлчилнэ; role юу ч эзэмшдэггүй).
DROP OWNED BY gerege_nexus_public;
REVOKE gerege_nexus_public FROM gerege_nexus_api;

-- Role нь кластерын өмч (00115-тай адил): өөр өгөгдлийн сан эрх олгосон хэвээр
-- бол DROP унаж буцаалтыг бүхэлд нь унагах тул үлдээгээд мэдэгдэл бичнэ.
-- +goose StatementBegin
DO $drop$
BEGIN
    DROP ROLE IF EXISTS gerege_nexus_public;
EXCEPTION WHEN dependent_objects_still_exist OR insufficient_privilege OR object_in_use THEN
    RAISE NOTICE 'left role gerege_nexus_public in place: %', SQLERRM;
END
$drop$;
-- +goose StatementEnd
