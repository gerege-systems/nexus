### Changed — CI: Security ба Downstream-д PR-ийн хуучин гүйлт цуцлагддаг, үлдсэн job бүр хугацааны хязгаартай (2026-11-12)

- **Юу** (workflow тус бүр):
  - [`security.yml`](../.github/workflows/security.yml) — `concurrency` (`ci.yml`-ийн хэлбэр): PR-д
    шинэ commit ирэхэд өмнөх head-ийн гүйлт цуцлагдана; `main`-ийн push ба долоо хоногийн хуваарьт
    гүйлт хэзээ ч цуцлагдахгүй, хүлээхгүй (бүлэг нь гүйлтийн өөрийн id). `timeout-minutes: 15` хоёр
    job-д. Path шүүлт **нэмээгүй**: «Vulnerability Check», «Static Security Scan» хоёулаа `main`-ийн
    заавал шалгалт — шүүгдсэн шалгалт хэзээ ч мэдээлдэггүй, PR хүлээсээр үлдэнэ.
  - [`downstream.yml`](../.github/workflows/downstream.yml) — мөн тэр `concurrency`,
    `timeout-minutes: 15`. Path шүүлт нэмээгүй: «Minimal distribution» заавал шалгалт.
  - [`distribution-ci.yml`](../.github/workflows/distribution-ci.yml),
    [`distribution-security.yml`](../.github/workflows/distribution-security.yml) — зөвхөн
    `timeout-minutes` (Build and test 45, Lint 30, хоёр scan 30). `concurrency` **зориуд нэмээгүй**:
    эдгээр нь distribution-ий репогоос дуудагддаг (`workflow_call`) бөгөөд бүлэг нь дуудагчийн
    контекстоор бодогдоно — дуудагч ижил нэртэй бүлэгтэй бол GitHub гүйлтийг deadlock гэж цуцална;
    дуудагчийн `main`-ийн гүйлтээс deploy хамаардаг эсэхийг эндээс харах боломжгүй. Толгойн тайлбарт
    «дуудагч өөрөө зарлана» гэж бичив.
  - [`ghcr-retention.yml`](../.github/workflows/ghcr-retention.yml) — `timeout-minutes` (Resolve 10,
    Prune 15). Энэ workflow deploy-ийн concurrency бүлгийг эзэлдэг тул гацсан job дараагийн бүх
    deploy-г барих байв. Бүлэг, runner (`ubuntu-latest`) хэвээр.
  - [`eid-smoke.yml`](../.github/workflows/eid-smoke.yml) — **өөрчлөөгүй**: `concurrency`
    (`cancel-in-progress: true`) ба `timeout-minutes: 5` аль хэдийн байсан.
  - `release.yml`, `deploy-dev.yml`-ийн хязгаарууд тус тусын өөрчлөлтөд (release-ийн шалгалт,
    runner-ийн хамгаалалт); `ci.yml` өмнөх өөрчлөлтөөр хийгдсэн. `native-clients.yml`,
    `native-release.yml` энэ өөрчлөлтөд хөндөгдөөгүй (тусдаа ажил).
- **Яагаад:** 2026-11-12-ны шинжилгээгээр Actions-ийн зарцуулалт долоо хоногт ~15,900 «төлбөрт
  дүйцэх» минут (тооцоолол, бодит нэхэмжлэл биш). `ci.yml`-ээс гадна `Security` (PR-д 140 гүйлт / 7
  хоног) ба `Downstream` (207) нь PR-д дараалан түлхэхэд хуучин head дээр дуустлаа ажилладаг байв.
  Хязгааргүй job гацвал GitHub-ийн анхдагч 6 цаг болтол runner-ийг барина.
- **Хаана:** дээрх таван workflow файл. Job-ын нэрс, эрх (`contents: read`), action-ий SHA pin-үүд
  хэвээр; шинэ action нэмээгүй.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. `security.yml`, `downstream.yml` энэ PR-ийн CI-д
  өөрсдөө ажиллана. `distribution-*.yml` (distribution-ий репогоос `@main`-аар дуудагдана) ба
  `ghcr-retention.yml` (хуваарь / гараар) PR дээр ажилладаггүй — **анхны бодит гүйлт нь merge-ийн
  дараа**.
- **Үлдсэн:**
  - Заавал шалгалтуудыг (Security, Downstream) backend өөрчлөгдөөгүй PR дээр алгасуулаагүй: алгассан
    заавал шалгалт «амжилттай» гэж тооцогддог тул буруу шүүлт аюулгүй байдлын хаалгыг чимээгүй
    нээнэ; хэмнэлт нь ийм PR бүрд ~5 минут.
  - `ci.yml`-ийн `Build` job (заавал шалгалт биш) нь `images` job-ын аль хэдийн хөрвүүлдгийг дахин
    хөрвүүлдэг — хасах эсэх шийдэгдээгүй.
  - Хамгийн том хэсэг — PR бүр дээрх native runner-ууд — тусдаа ажлаар хийгдэж байна.
