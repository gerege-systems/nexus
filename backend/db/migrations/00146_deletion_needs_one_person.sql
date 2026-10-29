-- Байгууллага устгах хоёр хүний дүрэм хасагдсан (internal/operator/tenants
-- ScheduleDeletion): нэг оператор шууд 30 хоногийн дараа товлоно. Хүсэлт ба
-- зөвшөөрлийн хүснэгт уншигч, бичигчгүй болсон тул хасагдана. Хүсэлт, зөвшөөрөл
-- бүр operator_audit-д хэвээр бичигдсэн.

-- +goose Up
DROP TABLE IF EXISTS operator.pending_approvals;

-- +goose Down
CREATE TABLE operator.pending_approvals (
    id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    action           VARCHAR(100)  NOT NULL,
    target_type      VARCHAR(64)   NOT NULL,
    target_id        VARCHAR(200)  NOT NULL,
    payload          JSONB         NOT NULL DEFAULT '{}'::jsonb,
    requested_by     UUID          NOT NULL,
    requested_reason VARCHAR(4000) NOT NULL,
    requested_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    expires_at       TIMESTAMPTZ   NOT NULL,
    approved_by      UUID,
    approved_at      TIMESTAMPTZ,
    rejected_by      UUID,
    rejected_at      TIMESTAMPTZ,
    rejected_reason  VARCHAR(4000) NOT NULL DEFAULT '',
    executed_at      TIMESTAMPTZ,
    CONSTRAINT pending_approvals_two_people CHECK (approved_by IS NULL OR approved_by <> requested_by)
);
CREATE INDEX idx_pending_approvals_open ON operator.pending_approvals (requested_at DESC)
    WHERE approved_at IS NULL AND rejected_at IS NULL AND executed_at IS NULL;
GRANT SELECT, INSERT, UPDATE ON operator.pending_approvals TO gerege_nexus_operator;
GRANT SELECT, INSERT, UPDATE, DELETE ON operator.pending_approvals TO gerege_nexus_api;
