# changelog.d — нэг өөрчлөлт, нэг файл

Гаргаагүй өөрчлөлтийн бичлэгийг `CHANGELOG.md`-ийн `## [Unreleased]` дор шууд бичихгүй,
энд тусдаа файлаар бичнэ. Зэрэг нээлттэй PR бүр CHANGELOG-ийн нэг мөрийг засдаг байсан тул
хоёр дахь нь merge болох бүрд conflict гарч, CI дахин ажилладаг байв (2026-09-25-нд нэг PR
гурван удаа). Тусдаа файл өөр PR-тай хэзээ ч мөр хуваалцахгүй.

## Бичих

- Нэр: `changelog.d/<YYYY-MM-DD>-<сэдэв>.md` — жишээ нь `2026-09-25-console-rate-limit.md`.
  Огноо нь нэгтгэх үеийн дарааллыг (шинэ нь дээр) тогтооно.
- Агуулга: `CHANGELOG.md`-ийн хэлбэртэй **нэг** `### <Төрөл> — <гарчиг> (<огноо>)` хэсэг
  (Added / Changed / Fixed / Removed / Security), доор нь юу · яагаад · хаана (файл,
  migration, PR) · хэрхэн шалгасан · үлдсэн.
- Холбоос энэ хавтаснаас харьцангуй (`../docs/OPERATIONS.md`); нэгтгэхэд `../` автоматаар хасагдана.

## Нэгтгэх (release)

Журам нэг л байна, эх нь [DEVELOPMENT.md — Release ба deploy](../DEVELOPMENT.md#release-ба-deploy).
Энд зөвхөн changelog-ийн тал:

1. **Release нь feature PR-ийн сүүлийн commit.** Нэгтгэхийн тулд тусдаа PR (`release/vX.Y.Z`,
   «collect» PR) нээхгүй. Салбараа `main` дээр rebase хийсний дараа:

   ```sh
   node scripts/changelog.mjs collect
   ```

   Энэ нь `changelog.d/`-д байгаа бүх фрагментыг (өмнө нь release-гүй merge болсон PR-уудынхыг ч)
   `## [Unreleased]`-ийн дээд хэсэгт шинэ нь дээр байхаар оруулж, файлуудыг устгана.
2. **Мөн тэр commit-д** `## [Unreleased]`-ийн яг доор `## [X.Y.Z] - YYYY-MM-DD` гарчиг нэмнэ —
   нэгтгэсэн бичлэгүүд түүний дор орж, `[Unreleased]` дахин хоосорно — ба
   `backend/internal/platform/config/version.go`-ийн `PlatformVersion`-ийг `X.Y.Z` болгоно. CI хоёрыг
   тулгана. Commit-ийн гарчиг: `release: X.Y.Z`.
3. **Tag нь merge commit дээр, annotated.** PR merge болсны дараа:

   ```sh
   git tag -a backend/vX.Y.Z <merge commit-ийн SHA> -m "backend/vX.Y.Z"
   git push origin backend/vX.Y.Z
   ```

   `release.yml` тэр tag дээр тэмдэглэлээ `CHANGELOG.md`-ийн `## [X.Y.Z]` хэсгээс уншиж GitHub
   release гаргана. Lightweight tag (`-a`-гүй) тавихгүй; `## [X.Y.Z]` гарчигтай хувилбар бүр tag-тай.

**Release-гүй merge.** Засваруудын багц PR зөвхөн фрагментуудтайгаа — нэгтгэлгүй, хувилбар
ахиулалгүй — merge болж болно. Фрагментууд `main`-д үлдэж, дараагийн release-ийн `collect`
тэднийг авна. Tag тавихгүй.

## CI

`Lint` job нь `node scripts/changelog.mjs guard`-аар PR `## [Unreleased]`-д шууд бичсэн
эсэхийг шалгана. Release commit бичлэгүүдийг `## [X.Y.Z]` гарчгийн дор оруулдаг тул
`[Unreleased]` хоосон хэвээр үлдэж, guard-д саад болохгүй; фрагментыг цөөрүүлж буй PR-ийг
guard ямар ч тохиолдолд зөвшөөрнө. Гаргасан хувилбарын хэсгүүдийг (эвдэрсэн холбоос засах гэх
мэт) засаж болно. Guard фрагмент **байхыг** шаарддаггүй — түүнийг PR-ийн загварын checklist
сануулна.
