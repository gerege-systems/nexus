-- Мэдэгдэл утас руу ч очно (APNs).
--
-- 00149-ийн мэдэгдэл бүр хонхонд харагдаж, нэг удаа мэйлээр явж болдог. Одоо
-- push-ээр ч: `push_state` нь мэйлийн `email_state`-ийн хэлбэр — шинэ мөр
-- 'pending', илгээгч (`internal/workspace/pushtokens/deliver.go`) 'claimed'
-- болгож аваад 'sent' / 'failed' / 'none' (утасгүй хүн) тавина.
--
-- Хуучин мөрүүд 'none': баганыг 'none' анхдагчтай нэмээд дараа нь анхдагчийг
-- 'pending' болгосон тул APNs асаасан өдөр хуримтлагдсан мэдээ утас руу
-- цутгахгүй (илгээгч ч бас нэг цагаас хуучныг авахгүй). Тогтмол анхдагчтай
-- ADD COLUMN нь хүснэгтийг дахин бичихгүй.
--
-- Эрх нэмэхгүй: tenant role зөвхөн `read_at`-ийг шинэчилдэг (00149-ийн
-- баганын эрх) — хүн өөрийн мэдэгдлийг «илгээсэн» гэж тэмдэглэж чадахгүй.

-- +goose Up

ALTER TABLE registry.notifications
    ADD COLUMN IF NOT EXISTS push_state VARCHAR(16) NOT NULL DEFAULT 'none'
        CHECK (push_state IN ('none', 'pending', 'claimed', 'sent', 'failed')),
    ADD COLUMN IF NOT EXISTS push_sent_at TIMESTAMPTZ;

ALTER TABLE registry.notifications ALTER COLUMN push_state SET DEFAULT 'pending';

CREATE INDEX IF NOT EXISTS idx_notifications_push_pending
    ON registry.notifications (created_at) WHERE push_state = 'pending';

-- +goose Down

DROP INDEX IF EXISTS registry.idx_notifications_push_pending;
ALTER TABLE registry.notifications DROP COLUMN IF EXISTS push_sent_at;
ALTER TABLE registry.notifications DROP COLUMN IF EXISTS push_state;
