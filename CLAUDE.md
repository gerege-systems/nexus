# Gerege Nexus — Claude-д

- **Хэл:** код, кодын тайлбар, commit-ийн гарчиг — англи. Баримт (`docs/`, README, CHANGELOG) — монгол.
  Хэрэглэгчийн интерфейс ба API-ийн хэл: монгол, англи хоёр л.
- **Release:** тусдаа `release/vX.Y.Z` PR бүү нээ. Хувилбарын дугаар
  (`backend/internal/platform/config/version.go`), changelog-ийг feature PR-ийн сүүлийн commit болгоод
  (`main` дээр rebase хийсний дараа), merge commit дээр `backend/vX.Y.Z` tag тавь. Жижиг засваруудыг
  нэг release-д цуглуул. Дэлгэрэнгүй: [DEVELOPMENT.md](DEVELOPMENT.md).
- **Deploy** `main`-ийн CI-аас автоматаар nexus.gerege.net руу (`deploy-dev.yml`) — гэхдээ зөвхөн
  repo-ийн `NEXUS_LIVE` хувьсагч `true` болсны дараа (шилжилт: `docs/plans/`). Гараар давтан бүү
  ажиллуул — унавал log-ийг уншиж шалтгааныг засаад, тэр run merge commit-ийн SHA дээр амжилттай
  дууссан эсэхийг шалга.
- `git add -A` бүү хэрэглэ: файлуудыг нэрлэж stage хий.
- **Шинэ апп:** платформ өөрийн локал апп-тай байж болно. Хүсвэл түүнийгээ App Store-д илгээж нийтэлнэ.
  Гол аппууд App Store-той нийцтэй бичигдэнэ. Эхлэхээсээ өмнө [docs/APPS.md](docs/APPS.md)-ийг уншина.
- **Апп цэс:** платформ «Модуль / Тохиргоо» гэсэн тогтмол бүлэг өгөхгүй. Апп бүтээхдээ цэсний бүлгээ
  дотор нь юу байгаагаар нь нэрлэж (`labels`-ээр монголоор) зарла, дэлгэц бүр `parent_id`-ээр өөрийн
  бүлгээ нэрлэнэ. Дэлгэрэнгүй: [docs/MODULES.md — Цэсний бүлэг](docs/MODULES.md#цэсний-бүлэг).
- **Бүтцийн шилжилт** явагдаж байна: зорилтот бүтэц ба дараалал
  [docs/plans/2026-10-29-nexus-new-repo-design.md](docs/plans/2026-10-29-nexus-new-repo-design.md).
