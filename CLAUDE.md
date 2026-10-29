# Gerege Nexus — Claude-д

- **Release:** тусдаа `release/vX.Y.Z` PR бүү нээ. Хувилбарын дугаар, changelog-ийг feature PR-ийн
  сүүлийн commit болгоод (`main` дээр rebase хийсний дараа), merge commit дээр `backend/vX.Y.Z`
  tag тавь. Жижиг засваруудыг нэг release-д цуглуул. Дэлгэрэнгүй: [DEVELOPMENT.md — Release ба deploy](DEVELOPMENT.md#release-ба-deploy).
- **Deploy** `main`-ийн CI-аас автоматаар nexus.gerege.net руу гарна (`deploy-dev.yml`); гараар давтан бүү
  ажиллуул — унавал log-ийг уншиж шалтгааныг засаад, тэр run merge commit-ийн SHA дээр амжилттай дууссан эсэхийг шалга.
  nexus.gerege.mn 2026-10-25-нд хаагдсан.
- `git add -A` бүү хэрэглэ: энэ checkout-д өөр session-ууд ажилладаг; файлуудыг нэрлэж stage хий.
- **Апп цэс:** платформ «Модуль / Тохиргоо» гэсэн тогтмол бүлэг өгөхгүй. Апп бүтээхдээ цэсний бүлгээ
  дотор нь юу байгаагаар нь нэрлэж (`labels`-ээр монголоор) зарла, дэлгэц бүр `parent_id`-ээр өөрийн
  бүлгээ нэрлэнэ. Дэлгэрэнгүй: [docs/MODULES.md — Цэсний бүлэг](docs/MODULES.md#цэсний-бүлэг).
