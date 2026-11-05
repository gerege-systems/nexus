-- «Баримтын сан»: гарын үсэг зурсан баримт бүрд хүн өөрөө тайлбар бичнэ
-- (internal/workspace/signing/signed_list.go). Баримт нь өөрөө өөрчлөгдөхгүй,
-- зөвхөн сангийн жагсаалтад харагдах тэмдэглэл.

-- +goose Up
ALTER TABLE workspace.esign_sign_sessions
    ADD COLUMN note VARCHAR(500) NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE workspace.esign_sign_sessions DROP COLUMN note;
