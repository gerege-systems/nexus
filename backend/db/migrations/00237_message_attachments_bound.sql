-- Хавсралтын нийт хэмжээний хязгаар (2026-12-04): 00232-ийн 16 КБ нь backend-ийн зөвшөөрдөг (thumbnail тус бүр
-- ≤ 11000 тэмдэгт) 2-3 thumbnail-тай мессежийг CHECK-ээр унагадаг байв. Арван хавсралт хамгийн их талбартайгаа
-- ~130 КБ тул хязгаарыг 256 КБ болгоно; POST-ийн бие өөрөө 128 КБ-аар хязгаарлагдана.

-- +goose Up
ALTER TABLE registry.messages DROP CONSTRAINT messages_attachments_bounded;
ALTER TABLE registry.messages ADD CONSTRAINT messages_attachments_bounded CHECK (
    jsonb_typeof(attachments) = 'array' AND jsonb_array_length(attachments) <= 10
    AND octet_length(attachments::text) <= 262144) NOT VALID;
ALTER TABLE registry.messages VALIDATE CONSTRAINT messages_attachments_bounded;

-- +goose Down
DELETE FROM registry.messages WHERE octet_length(attachments::text) > 16384;
ALTER TABLE registry.messages DROP CONSTRAINT messages_attachments_bounded;
ALTER TABLE registry.messages ADD CONSTRAINT messages_attachments_bounded CHECK (
    jsonb_typeof(attachments) = 'array' AND jsonb_array_length(attachments) <= 10
    AND octet_length(attachments::text) <= 16384);
