-- +goose Up
-- The school one finished is picked from Mongolia's ten largest universities, «Бусад» typed (the owner,
-- 2026-11-22): the last choice «Бусад» lets set_profile_value take any other (00226).
UPDATE registry.profile_fields
SET kind = 'select',
    options = ARRAY['Монгол Улсын Их Сургууль', 'Шинжлэх Ухаан, Технологийн Их Сургууль',
                    'Анагаахын Шинжлэх Ухааны Үндэсний Их Сургууль', 'Монгол Улсын Боловсролын Их Сургууль',
                    'Санхүү, Эдийн Засгийн Их Сургууль', 'Хөдөө Аж Ахуйн Их Сургууль', 'Хүмүүнлэгийн Ухааны Их Сургууль',
                    'Хууль Сахиулахын Их Сургууль', 'Соёл Урлагийн Их Сургууль', 'Монголын Үндэсний Их Сургууль', 'Бусад']
WHERE code = 'person.education.institution';

-- +goose Down
UPDATE registry.profile_fields SET kind = 'text', options = '{}' WHERE code = 'person.education.institution';
