-- Консол урилга/сэргээх холбоос илгээхдээ тухайн хүний хүчинтэй хуучин
-- холбоосуудыг эхлээд хаадаг (`internal/operator/support/support.go`,
-- "retire the outstanding links"):
--
--   UPDATE registry.credential_grants SET redeemed_at = NOW() WHERE user_id = …
--
-- 00050 операторт зөвхөн SELECT, INSERT өгсөн ("операторт UPDATE эрх
-- хэрэггүй") — хаах алхам хожим нэмэгдсэн ч эрх нь дагаагүй. Үр дүнд нь
-- консолын "холбоос илгээх" бүх хүнд 42501-ээр унадаг байв (тест орчинд
-- 2026-10-09-нд илэрсэн).
--
-- Эрх ЗӨВХӨН redeemed_at баганад: хаах нь тэр нэг баганыг л бичдэг. Токены
-- hash, хугацаа, зорилгыг консол өөрчилдөггүй — users-ийн түгжээ тайлах
-- эрхтэй (00050) ижил зарчим.

-- +goose Up
GRANT UPDATE (redeemed_at) ON registry.credential_grants TO gerege_nexus_operator;

-- +goose Down
REVOKE UPDATE (redeemed_at) ON registry.credential_grants FROM gerege_nexus_operator;
