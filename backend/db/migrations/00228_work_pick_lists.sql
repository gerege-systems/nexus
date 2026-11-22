-- +goose Up
-- A person's position and profession are picked from a list, «Бусад» typed (the owner, 2026-11-22; as
-- contract.mn's 00059): the last choice «Бусад» lets set_profile_value take what the list has not (00226).
UPDATE registry.profile_fields
SET kind = 'select',
    options = ARRAY['Захирал', 'Гүйцэтгэх захирал', 'Дэд захирал', 'Хэлтсийн дарга', 'Менежер', 'Ахлах мэргэжилтэн', 'Мэргэжилтэн',
                    'Ерөнхий нягтлан бодогч', 'Нягтлан бодогч', 'Хуульч', 'Инженер', 'Программист', 'Борлуулалтын менежер',
                    'Худалдагч', 'Нярав', 'Жолооч', 'Багш', 'Эмч', 'Сувилагч', 'Ажилтан', 'Бусад']
WHERE code = 'person.position';
UPDATE registry.profile_fields
SET kind = 'select',
    options = ARRAY['Нягтлан бодогч', 'Санхүүч', 'Эдийн засагч', 'Хуульч', 'Менежер', 'Маркетер', 'Инженер', 'Барилгын инженер',
                    'Уул уурхайн инженер', 'Геологич', 'Программ хангамжийн инженер', 'Мэдээллийн технологич', 'Архитектор',
                    'Дизайнер', 'Эмч', 'Сувилагч', 'Эм зүйч', 'Багш', 'Сэтгүүлч', 'Орчуулагч', 'Тогооч', 'Жолооч', 'Бусад']
WHERE code = 'person.profession';

-- +goose Down
UPDATE registry.profile_fields SET kind = 'text', options = '{}' WHERE code IN ('person.position', 'person.profession');
