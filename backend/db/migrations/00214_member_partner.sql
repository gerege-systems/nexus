-- Ажилтан өөрийн байгууллагынхаа харилцагч ч байж болно. Гэрээ харилцагчтай байгуулагддаг (contract.mn), харин
-- хөдөлмөрийн гэрээ яг ажилтан ба байгууллагын хооронд байгуулагдана — 00200-ийн `partner_is_staff` тэдний
-- хүсэлт, зөвшөөрлийг хориглож байсан. Одоо хэзээ ч хориглохгүй. Гишүүнчлэл ба харилцагчийн холбоо тус тусдаа:
-- ажилтны яриа `staff`, харилцагчийнх хүний гэрийн орчны `org` яриа; суурь мэдээллээ хуваалцах зөвшөөрөл нь
-- харилцагч болох хүсэлт өөрөө (байгууллагын гишүүнчлэл түүнийг өгөхгүй).

-- +goose Up
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.partner_is_staff(p_a uuid, p_b uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT false
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.partner_is_staff(p_a uuid, p_b uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM registry.tenants h
          JOIN registry.tenants o ON o.kind = 'organisation'
          JOIN workspace.memberships m ON m.tenant_id = o.id AND m.user_id = h.owner_user_id AND m.active
         WHERE h.kind = 'personal'
           AND ((h.id = p_a AND o.id = p_b) OR (h.id = p_b AND o.id = p_a))
    )
$$;
-- +goose StatementEnd
