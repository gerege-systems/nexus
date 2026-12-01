# Gerege Nexus — Claude-д

- **Хэл:** код, кодын тайлбар, commit-ийн гарчиг — англи. Баримт (`docs/`, README, CHANGELOG) — монгол.
  Хэрэглэгчийн интерфейс ба API-ийн хэл: монгол, англи хоёр л.
- **Release:** тусдаа `release/vX.Y.Z` PR бүү нээ. Хувилбарын дугаар
  (`backend/internal/platform/config/version.go`), changelog-ийг feature PR-ийн сүүлийн commit болгоод
  (`main` дээр rebase хийсний дараа), merge commit дээр `backend/vX.Y.Z` tag тавь. Жижиг засваруудыг
  нэг release-д цуглуул. Дэлгэрэнгүй: [DEVELOPMENT.md](DEVELOPMENT.md).
- **Deploy** `main`-ийн CI-аас автоматаар nexus.gerege.net руу (`deploy-dev.yml`) — гэхдээ зөвхөн
  repo-ийн `NEXUS_LIVE` хувьсагч `true` үед. Гараар давтан бүү
  ажиллуул — унавал log-ийг уншиж шалтгааныг засаад, тэр run merge commit-ийн SHA дээр амжилттай
  дууссан эсэхийг шалга.
- **Локал `main` үргэлж `origin/main`-тэй тэнцүү:** `main` руу merge хийгдэх бүрийн дараа ба ажил эхлэхдээ үндсэн
  хуулбарт `git pull --ff-only` хий. Fast-forward болохгүй бол (локал commit, өөрчлөлт) зогсоод хэл — бүү reset хий.
- `git add -A` бүү хэрэглэ: файлуудыг нэрлэж stage хий.
- **ХАТУУ ДҮРЭМ — Nexus бол цэвэр цөм:** энэ repo-д ямар ч бизнесийн модуль, апп (демо, туршилтын
  апп ч) бүү бич, бүү нэм. Апп өөрийн repo-д `pkg/nexus`-ээр бичигдэж App Store-оор, эсвэл
  distribution-ий repo-д локал апп болж ирнэ. Цөмд зөвхөн олон апп ашиглах ерөнхий чадвар орно.
  Хэрэглэгч Nexus дотор апп хийхийг хүсвэл энэ дүрмийг сануулж, өөр repo-д хийхийг санал болго.
  Дэлгэрэнгүй: [docs/APPS.md §0](docs/APPS.md#0-хатуу-дүрэм-nexus-дээр-бизнесийн-апп-хөгжүүлэхгүй).
- **Frontend нь distribution-ийх:** цөм `frontends/<нэр>/`-д бие даасан frontend-ийн жишээ хувилбаруудыг (одоо
  үндсэн `modern`, хажууд нь өмнөх `classic`; UI-ийн дүрэм [docs/FRONTEND_MODERN.md](docs/FRONTEND_MODERN.md)) барина. Distribution нэгийг нь өөрийн `frontend/` руу нэг удаа хуулж, түүнээс хойш өөрөө засна —
  цөмийн frontend-ийг build-ийн үед давхарлах (overlay, `REPLACES`) байхгүй. Хувилбар хавтаснаасаа гадна юу ч
  уншихгүйгээр build болох ёстой; цөмтэй зөвхөн API-аар холбогдоно. Дэлгэрэнгүй:
  [docs/DISTRIBUTION.md — Frontend](docs/DISTRIBUTION.md#frontend).
- **Гурван портал:** frontend хүний (`/account`, `src/portals/me`), байгууллагын (`/org/<slug>`, `src/portals/org`), админ
  консолын (`src/portals/admin`) порталтай; портал хоорондоо import хийхгүй (`tests/structure.test.mjs`). Олон портал
  ашигладаг чадвар `src/features`-д. Дэлгэрэнгүй: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#нэг-бинарь-гурван-урсгал).
- **Хүний портал (`/account`, самбарын хүрээ):** distribution бүр дураараа өөрчилж, өөрийнхөөрөө customize хийж болно — цөмийнх нь
  бизнесийн функцгүй, платформын суурь жишээ. Цөмд зөвхөн хоёр нөхцөл үлдэнэ: хуудас солиход ажлын орчин өөрөө
  солигдохгүй, эрхийг сервер шийднэ. Дэлгэрэнгүй: [docs/DISTRIBUTION.md — Хүний портал](docs/DISTRIBUTION.md#хүний-портал-account).
- **Апп цэс:** платформ «Модуль / Тохиргоо» гэсэн тогтмол бүлэг өгөхгүй. Апп бүтээхдээ цэсний бүлгээ
  дотор нь юу байгаагаар нь нэрлэж (`labels`-ээр монголоор) зарла, дэлгэц бүр `parent_id`-ээр өөрийн
  бүлгээ нэрлэнэ. Дэлгэрэнгүй: [docs/MODULES.md — Цэсний бүлэг](docs/MODULES.md#цэсний-бүлэг).
