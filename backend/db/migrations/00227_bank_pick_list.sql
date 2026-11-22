-- +goose Up
-- «Банк» is picked from the banks the Bank of Mongolia licenses, never typed (the owner, 2026-11-22; as
-- contract.mn's 00059): a person's and an organisation's alike.
UPDATE registry.profile_fields
SET kind = 'select',
    options = ARRAY['Хаан банк', 'Голомт банк', 'Худалдаа хөгжлийн банк', 'Хас банк', 'Төрийн банк', 'Капитрон банк',
                    'Чингис хаан банк', 'Үндэсний хөрөнгө оруулалтын банк', 'Тээвэр хөгжлийн банк', 'Богд банк', 'Ариг банк',
                    'Кредит банк', 'М банк', 'Монгол Улсын Хөгжлийн банк']
WHERE code IN ('person.bank.name', 'org.bank.name');

-- +goose Down
UPDATE registry.profile_fields SET kind = 'text', options = '{}' WHERE code IN ('person.bank.name', 'org.bank.name');
