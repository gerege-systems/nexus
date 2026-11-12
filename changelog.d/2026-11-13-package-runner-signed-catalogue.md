### Security — package-runner мөрийг гарын үсэгтэй каталогтой тулгаж, контейнерийг root-гүй, CPU хязгаартай асаана (2026-11-13)

- **Юу:**
  - Runner `operator.packages`-ийн мөрийг deploy хийхээс өмнө **өөрөө** шалгасан каталогтой тулгана
    (`APP_CATALOG_URL`-ийн баримт `APPSTORE_PUBLIC_KEY`-ээр, API-тай ижил `internal/platform/catalog`):
    app id, хувилбар, slug, image таарахгүй бол татахгүй, асаахгүй; контейнер каталогийн манифестаар асна.
    Татгалзалт `failed_version` болохгүй (каталог хоцорч магадгүй) — `last_error`-д бичигдэж дараагийн
    удаа дахин шалгагдана. Каталогийг минутад нэгээс ихгүй, зөвхөн deploy асуухад шинэчилнэ.
  - Контейнер: `User 65532:65532` (root биш), CPU хязгаар (анхдагч 1 CPU), `MemorySwap` = `Memory`
    (анхдагч 512 MB). Манифестын шинэ `package.memory_mb` (64–4096), `package.milli_cpu` (100–4000)
    анхдагчийг өөрчилнө; runner ч дээд хязгаарыг дахин барина. `CapDrop ALL`, `no-new-privileges`,
    read-only root + `/tmp` tmpfs, 256 pid хэвээр.
- **Яагаад:** runner мөрөнд итгэдэг байсан — `operator.packages`-д бичиж чадах хэн ч зөвшөөрсөн registry
  доторх дурын image-ийг DB role-той асааж чадна; контейнер root-оор, CPU хязгааргүй ажиллаж байв
  (дотоод шинжилгээ security M10).
- **Нийтлэгч анзаарах зүйл:** image uid 65532-оор ажиллана — зөвхөн root уншдаг файлтай эсвэл `/tmp`-аас
  өөр газар бичдэг image асахгүй (`/healthz` хүлээгдэж байгаад шинэ хувилбар буцаагдана, хуучин нь үйлчилсээр).
- **Хаана:** `backend/internal/server/packagerunner/{runner,docker}.go`, `backend/cmd/package-runner/main.go`,
  `backend/pkg/catalog/package.go`, `.env.example`, [Багц апп](../docs/PACKAGES.md).
- **Хэрхэн шалгасан:** `runner_test.go` — каталог уншигдахгүй, апп байхгүй, өөр хувилбар/slug/image бол
  deploy татгалзаж юу ч татахгүй, таарвал каталогийн манифест мөрийнхийг орлоно; `docker_test.go` —
  контейнерийн spec (user, capability, read-only, tmpfs, memory/swap/CPU/pid), манифестын хязгаар caps-д
  баригдана; `pkg/catalog/package_test.go` — хязгаараас гадуурх утга татгалзагдана. Зөвхөн CI дээр гүйнэ —
  локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** runner-ийн орчинд `APP_CATALOG_URL`, `APPSTORE_PUBLIC_KEY` (мөн `APP_CATALOG_TOKEN`,
  `APP_CATALOG_CHANNEL` хэрэглэдэг бол) байх ёстой — байхгүй бол шалгалт алгасагдаж ERROR лог бичнэ
  (серверийн тохиргоо, энэ repo-оос гадуур). Багц бүрийг тусдаа Docker network-д салгах нь compose/infra
  өөрчлөлт — хийгээгүй. Кодоор бүртгэсэн локал багц (`RegisterLocal`) runner-ийн binary-д байхгүй бол
  татгалзагдана. `pack.json` хуучирсан.
