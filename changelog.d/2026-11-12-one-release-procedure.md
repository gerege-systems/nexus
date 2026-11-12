### Changed — Release ба changelog-ийн журам нэг болов (2026-11-12)

- **Юу:** [`changelog.d/README.md`](../changelog.d/README.md) фрагментуудыг «тусдаа PR-аар нэгтгэ» гэж,
  [`DEVELOPMENT.md`](../DEVELOPMENT.md) «feature PR-ийн сүүлийн commit болгон нэгтгэ, тусдаа release
  PR нээхгүй» гэж хоёр өөр зүйл хэлж байв. Одоо хоёулаа багийн бодитоор дагадаг нэг журмыг хэлнэ:
  1. feature PR-ийн сүүлийн commit (`release: X.Y.Z`) — `node scripts/changelog.mjs collect`,
     `## [X.Y.Z] - YYYY-MM-DD` гарчиг, `PlatformVersion`;
  2. merge commit дээр **annotated** tag `backend/vX.Y.Z` (командыг нь бичсэн) — `release.yml`
     GitHub release гаргана; lightweight tag тавихгүй, гарчигтай хувилбар бүр tag-тай;
  3. засваруудын багц PR зөвхөн фрагментуудтайгаа, release-гүй merge болж болно — фрагментууд
     `main`-д үлдэж дараагийн release-ийн `collect`-д орно.
  `scripts/changelog.mjs`-ийн тайлбар («run it in its own pull request») мөн зассан; скриптийн код
  өөрчлөгдөөгүй. README-ийн «CI» хэсэг guard юуг шалгадаг, юуг шалгадаггүйг (фрагмент байхыг
  шаарддаггүй) хэлнэ.
- **Яагаад:** зөрчилтэй хоёр заавар байхад аль нь хүчинтэй нь тодорхойгүй; бодит түүх нь
  DEVELOPMENT.md-ийнх (жишээ нь `release: 1.145.0` нь feature PR-ийн сүүлийн commit, 2026-11-12-ны
  засварын багцууд фрагментуудтайгаа merge болсон). Tag-ийн хэлбэрийг журамд бичээгүй байсан тул
  холилдсон: `backend/v*` 96 tag-ийн 63 нь annotated, 33 нь lightweight.
- **Хаана:** [`changelog.d/README.md`](../changelog.d/README.md) («Нэгтгэх», «CI»), [`DEVELOPMENT.md`](../DEVELOPMENT.md)
  («Release ба deploy» 1, 3), `scripts/changelog.mjs` (тайлбар).
- **Хэрхэн шалгасан:** `git log`, `git for-each-ref refs/tags`, `CHANGELOG.md`-ийн гарчгууд,
  `scripts/changelog.mjs`-ийн guard-ийн логиктой тулгасан. Локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** одоо байгаа tag-ууд хөндөгдөөгүй — 33 lightweight tag хэвээр, `CHANGELOG.md`-д гарчигтай
  гурван хувилбар tag-гүй (`1.82.0` — репо шилжихийн өмнөх суурь, `1.115.0`, `1.115.1`). Tag үүсгэх,
  зөөх нь энэ өөрчлөлтийн ажил биш. Guard бичлэг байхыг шаарддаггүй хэвээр; `CHANGELOG.md` (одоо ~260 KB) хурдан
  өсдөг — хуваах эсэх шийдэгдээгүй.
