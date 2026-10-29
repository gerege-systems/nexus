-- Зөвшөөрөл (OAuth consent) байгууллага бүрээр өгөгдөнө.
--
-- `workspace.oauth2_consents`-ийн мөр нь хүний тухайн үед ажиллаж байсан
-- байгууллагынх (SaveConsent нь claims.WorkspaceID-г бичнэ), RLS нь зөвхөн
-- тэр байгууллагын мөрийг харуулна (00032, `tenant_isolation`). Харин UNIQUE нь
-- (user_id, client_id) байсан тул нэг хүн нэг client-д хоёр дахь байгууллагаас
-- зөвшөөрөл өгөхөд харагдахгүй мөртэй мөргөлдөж, бичигдэж чаддаггүй байв.
-- Бодлого ба давтагдашгүй байдал нэг зүйл хэлнэ: (tenant_id, user_id,
-- client_id). GetConsent ч tenant-аар шүүнэ.

-- +goose Up
ALTER TABLE workspace.oauth2_consents DROP CONSTRAINT oauth2_consents_user_id_client_id_key;
ALTER TABLE workspace.oauth2_consents
    ADD CONSTRAINT oauth2_consents_tenant_user_client_key UNIQUE (tenant_id, user_id, client_id);
-- Хуучин UNIQUE нь user_id-ийн FK-г (хүн устахад) болон RevokeConsent-ийн
-- (user_id, client_id) хайлтыг индексээр хангадаг байв.
CREATE INDEX idx_oauth2_consents_user ON workspace.oauth2_consents (user_id, client_id);

-- +goose Down
-- Хуучин хэлбэрт нэг хүн нэг client-д нэг л мөртэй; хамгийн сүүлд өгсөн нь үлдэнэ.
DELETE FROM workspace.oauth2_consents c
 USING workspace.oauth2_consents newer
 WHERE newer.user_id = c.user_id AND newer.client_id = c.client_id
   AND (newer.granted_at, newer.id) > (c.granted_at, c.id);
DROP INDEX IF EXISTS workspace.idx_oauth2_consents_user;
ALTER TABLE workspace.oauth2_consents DROP CONSTRAINT oauth2_consents_tenant_user_client_key;
ALTER TABLE workspace.oauth2_consents
    ADD CONSTRAINT oauth2_consents_user_id_client_id_key UNIQUE (user_id, client_id);
