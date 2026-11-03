### Changed — «Ур чадвар» нь AI туслахын Skills сан боллоо (2026-11-03)

- **Юу:** `/work/skills` нь Зах (Market), Суурилсан (Built-in), Суулгасан (Installed) гэсэн гурван хэсэгтэй.
  Зах нь ангиллаар (контент, дизайн, өгөгдөл, судалгаа, бүтээмж, маркетинг) 14 ур чадвар санал болгоно
  (ux-designer, content-research-writer, mongolian-editor, translation, copywriting, seo, sql-analyst,
  data-analyst, academic-researcher, grill-me, contract-reviewer, meeting-notes, email-writer,
  presentation-builder). «+» дарахад суулгана, карт бүр хэдэн хүн суулгасныг харуулна. Суурилсан нь Nexus-ийн
  таван ажил (хүсэлт ангилах, сарын тайлан, гишүүн урих, аюулгүй байдлын шалгалт, өглөөний тойм). Хүн өөрийн ур
  чадварыг нэр, «хэзээ хэрэглэх», заавартайгаар үүсгэнэ.
- **Туслах хэрхэн ашиглах:** асаалттай ур чадваруудын нэр, тайлбар системийн зааварт орно; даалгаварт тохирохыг
  туслах `use_skill` хэрэгслээр дуудаж зааврыг нь уншина (`internal/workspace/ai/skills.go`). «/»-ээр нэрлэж ч болно.
- **Хаана:** `internal/workspace/person/{skills.go,skill_catalog.go}`, migration 00183 (`person_skills.description`),
  `POST /api/v1/me/skills/{id}` (суулгах), `frontend/src/features/work/skills.tsx`.
- **Шалгасан:** `person/skills_db_test.go`, `ai/skills_test.go`, `tests/work-tools.test.tsx`, локал дээр суулгалт.
