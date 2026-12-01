### Changed — «Холболт» ба «Файлын сан» нэг «Холболт ба файл» дэлгэц (2026-12-01)

- **Юу:** esign-ийнх шиг нэг дэлгэц: дээр нь «Холболт · N / M холбогдсон» — Google Drive, Dropbox, Google Meet
  тус бүр карт (тэмдэг, нэр, төлөв, «Холбох» / «Салгах»); доор нь «Хадгалах сан» — холбогдсон Drive-ийн файлууд, эсвэл
  «Холбогдсон Google Drive алга». Цэсэнд «Файлын сан» мөр байхгүй (`backend/internal/workspace/menu`),
  `/account/settings/storage`, `/org/<slug>/settings/storage` нэгдсэн дэлгэц рүү чиглэнэ.
- **Хаана:** `features/integrations/{connections,storage}.tsx`, `next.config.ts`, цэс ба түүний тест.
