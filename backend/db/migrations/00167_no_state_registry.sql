-- ХУР (XYP)-ийн лавлагааны эрх цөмөөс явав.
--
-- Nexus ХУР-тай шууд холбогддоггүй: kernel/xyp клиент, nexus.StateRegistry
-- гэрээ ба түүний mock (XYP_MOCK_MODE) хасагдсан. 00024 `xyp.*` нэрээр нэмж,
-- 00057 `egov.citizen.read` / `egov.company.read` болгож нэрийг сольсон хоёр эрх
-- үлдэж, эрхийн дэлгэцэд хэн ч хэрэгжүүлдэггүй мөр болж харагдана.
-- `egov.read` нь ХУР-тай холбоогүй тул үлдэнэ.

-- +goose Up

DELETE FROM workspace.role_permissions rp
 USING registry.permissions p
 WHERE rp.permission_id = p.id
   AND p.code IN ('egov.citizen.read', 'egov.company.read', 'xyp.citizen.read', 'xyp.company.read');
DELETE FROM registry.permissions
 WHERE code IN ('egov.citizen.read', 'egov.company.read', 'xyp.citizen.read', 'xyp.company.read');

-- +goose Down

-- Сэргээхгүй: тэдгээрийг үйлчлэх код байхгүй.
