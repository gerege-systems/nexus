### Changed — CODEOWNERS: `main` одоо хамгаалалттай гэдгийг хэлнэ (2026-11-12)

- **Юу:** `.github/CODEOWNERS`-ийн тайлбарын «өнөөдөр юу ч merge-ийг хаадаггүй, `main` салбар
  хамгаалалтгүй» гэсэн догол мөр (`gh api … 404` нотолгоотой) үнэн байхаа больсон. 2026-11-12-нд
  `main`-д хамгаалалт тавигдсан бөгөөд догол мөр одоо түүнийг хэлнэ:
  - pull request заавал, **0** зөвшөөрөл (approval) — ганц эзэн өөрийн PR-ийг зөвшөөрч чадахгүй тул
    нэг зөвшөөрөл шаардвал merge бүр зогсох эсвэл тойрогдох байсан; code-owner review шаардахгүй;
  - 14 заавал шалгалт, job-ын нэрээр: Lint, Test (1/4)–(4/4), Frontend Build, Shellcheck (`ci.yml`);
    Minimal distribution (`downstream.yml`); macos, windows, android, «Every client with tests runs
    them» (`native-clients.yml`); Vulnerability Check, Static Security Scan (`security.yml`);
  - админд ч хүчинтэй; `main` руу force-push, салбарыг устгах хориотой.
  Мөн: шалгалтууд нэрээр шаардагддаг тул job-ын нэрийг workflow ба хамгаалалтад хамт солино;
  салбар `main`-тай тэнцүү байхыг шаардахгүй («strict» унтраалттай). [`DEVELOPMENT.md`](../DEVELOPMENT.md)-ийн
  «`backend/pkg/nexus`-д хүрэх PR» хэсгийн «`main` салбар хамгаалалтгүй» гэсэн мөр мөн засагдав.
- **Яагаад:** тайлбар хоёр дахь удаагаа бодит тохиргооноос зөрсөн (эхлээд хуулагдсан репогийн «13
  шалгалт», дараа нь «хамгаалалтгүй»). Одоо уншиж шалгах командыг хамт бичсэн.
- **Хаана:** `.github/CODEOWNERS` (зөвхөн тайлбар — эзэмшлийн мөрүүд хэвээр), `DEVELOPMENT.md`.
- **Хэрхэн шалгасан:** `gh api repos/gerege-systems/nexus/branches/main/protection`-ийг 2026-11-12-нд
  уншсан: 14 шалгалтын нэрс дээрхтэй яг таарна, `required_approving_review_count: 0`,
  `require_code_owner_reviews: false`, `enforce_admins: true`, `strict: false`, force-push ба устгал
  хориотой. Локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** review хаалт болоогүй хэвээр — хоёр дахь хянагч гарч ирэхэд code-owner review-г
  асаана (CODEOWNERS-ийн тайлбарт). `DEVELOPMENT.md` өөрчлөгдсөн тул commit хийгдсэн `pack.json`
  хуучирсан — PR-ийн CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.
