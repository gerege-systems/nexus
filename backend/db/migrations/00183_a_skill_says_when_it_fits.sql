-- Ур чадвар хэзээ тохирохоо хэлнэ.
--
-- «Work»-ийн ур чадвар нь AI туслахад заадаг зүйл: нэр, хэзээ тохирох тайлбар,
-- хэрхэн хийх заавар. Туслах асуусан хүний асаалттай ур чадваруудын нэр,
-- тайлбарыг хараад тохирохын зааврыг `use_skill`-ээр уншина
-- (internal/workspace/ai, internal/workspace/person/skills.go). Хүний өөрийн
-- ур чадварт тайлбар хэрэгтэй болсон тул багана нэмнэ. Сан дахь ур чадварын
-- тайлбар кодод (skill_catalog.go) байх тул тэдний мөрөнд хоосон үлдэнэ.

-- +goose Up
ALTER TABLE registry.person_skills ADD COLUMN description VARCHAR(500) NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE registry.person_skills DROP COLUMN description;
