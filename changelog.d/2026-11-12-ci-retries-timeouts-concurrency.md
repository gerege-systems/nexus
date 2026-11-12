### Changed — CI: shellcheck-ийн таталт дахин оролддог, PR-ийн хуучин гүйлт цуцлагддаг, job бүр хугацааны хязгаартай (2026-11-12)

- **Юу** ([`ci.yml`](../.github/workflows/ci.yml)):
  - **Shellcheck.** Тогтоосон хувилбарын (v0.11.0) архивыг гүйлт бүр github.com-оос дахин
    оролдлогогүйгээр татдаг байв. Одоо архив кэшлэгдэнэ (`actions/cache`, түлхүүр нь хувилбар ба
    sha256), кэш байхгүй үед л татна, татахдаа 6 удаа 10 секундийн зайтай дахин оролдоно. sha256 нь
    кэшээс ирсэн ч, татсан ч шалгагдана. Runner-ийн өөрийн shellcheck-ийг зориуд хэрэглээгүй хэвээр:
    хувилбар нь өөр олдвор өгдөг (job-ын тайлбарт).
  - **`concurrency`.** Pull request-д шинэ commit ирэхэд өмнөх head-ийн гүйлт цуцлагдана (бүлэг нь
    PR-ийн дугаар). `main`-ийн push-ийн гүйлт хэзээ ч цуцлагдахгүй, хүлээхгүй: бүлэг нь гүйлтийн өөрийн
    id тул хоёр гүйлт нэг бүлэгт орохгүй — merge бүрийн image өөрийн SHA-гаар баригдаж, `deploy-dev.yml`
    ба «Already tested» үүнд тулгуурладаг.
  - **`timeout-minutes`.** Хязгааргүй байсан долоон job-д: Already tested 5, Lint 15, Test 25,
    Frontend Build 25, Build 10, Image 30, Shellcheck 10 минут (2026-11-12-нд хэмжсэн ердийн хугацаа:
    4.5 / 7 / 10 / 2 / 4 мин, 6 сек — тус бүрийн хоёр дахинаас их). «Knowledge pack» аль хэдийн 10.
  - Job-ын нэрс, эрх (`contents: read`), action-ий SHA pin-үүд хэвээр; шинэ action нэмээгүй.
- **Яагаад:** 2026-11-05, 2026-11-08-нд `main`-ийн CI-ийн хоёр улаан гүйлт хоёулаа shellcheck-ийн
  таталт байсан (`curl: (22) … 504`) бөгөөд тус бүр тэр commit-ийн deploy-г алгасуулсан. PR-д
  дараалан түлхэхэд хуучин head-ийн гүйлт дуустлаа ажиллаж runner эзэлдэг байв. Хязгааргүй job
  гацвал GitHub-ийн анхдагч 6 цаг болтол runner ба PR-ийг барина.
- **Хаана:** `ci.yml`; [`DEVELOPMENT.md`](../DEVELOPMENT.md) («Release ба deploy»-ийн хугацааны мөр).
- **Хэрхэн шалгасан:** локалд ажиллуулаагүй — энэ PR-ийн CI өөрөө шалгуур (Shellcheck job кэшгүй
  анхны гүйлтдээ татаж, sha256 тулгана). Хоёр улаан гүйлтийн унасан алхам ба алдааны мөрийг run-ийн
  логоос уншсан.
- **Үлдсэн (энэ өөрчлөлтөд хийгээгүй):**
  - Тохиргооны ажил, файл биш (репогийн админ): `main`-д салбарын хамгаалалт / ruleset ба заавал
    шалгалтууд (одоо нэг ч шалгалт merge-ийг хаадаггүй); secret scanning + push protection;
    Dependabot security updates; Actions-ийн `sha_pinning_required`.
  - Шалгалтын цоорхой: бүтэн стекийн e2e тест (Playwright API-г stub хийдэг); байршсан schema-аас
    дээшлүүлэх тест ба expand/contract дүрмийн шалгалт (CI зөвхөн хоосон сан дээр migrate хийдэг);
    coverage хэмжилт; frontend-ийн хамаарлын audit, CodeQL, container image scan, image-ийн
    SBOM/гарын үсэг; workflow доторх shell-ийн lint (actionlint); Docker суурь image digest-ээр
    тогтоогоогүй, `dependabot.yml`-д `docker` ecosystem алга.
  - Бусад workflow-ийн job-ууд (`security.yml`, `downstream.yml`, `release.yml`, `deploy-dev.yml`,
    `ghcr-retention.yml`, `distribution-*.yml`) `timeout-minutes`-гүй хэвээр; `security.yml`,
    `downstream.yml`-д PR-ийн `concurrency` алга.
