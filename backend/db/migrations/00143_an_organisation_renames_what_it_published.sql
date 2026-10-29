-- Байгууллага нийтэлсэн үйлчилгээгээ дахин нийтлэхэд нэр нь солигдоно.
--
-- profile.PublishService нь `INSERT … ON CONFLICT (tenant_id, code) DO UPDATE
-- SET title` ашигладаг. PostgreSQL энэ хэлбэрт UPDATE эрх шаарддаг (мөргөлдөөн
-- гараагүй ч), харин 00090 tenant ролд зөвхөн SELECT, INSERT, DELETE өгсөн тул
-- POST /tenant/services бүр 500 буцаадаг байв. 00123-ын
-- `directory_is_renamed_by_its_owner` бодлого аль хэдийн бэлэн — зөвхөн grant
-- дутуу. Зөвхөн `title` багана: код, эзэн нь өөрчлөгдөхгүй.

-- +goose Up
GRANT UPDATE (title) ON registry.service_directory TO gerege_nexus_tenant;

-- +goose Down
REVOKE UPDATE (title) ON registry.service_directory FROM gerege_nexus_tenant;
