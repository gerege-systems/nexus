### Changed — Frontend нь distribution-ийх: `frontends/<нэр>/` хувилбарууд (2026-11-19)

- **Юу:** `frontend/` → `frontends/classic/`. Цөм frontend-ийн бие даасан жишээ хувилбаруудыг `frontends/`-д барина
  ([frontends/README.md](../frontends/README.md)). Distribution нэгийг нь өөрийн `frontend/` руу нэг удаа хуулж,
  түүнээс хойш өөрөө засна; цөмийн frontend-ийг build-ийн үед давхарлах (overlay, `REPLACES`) больсон.
- **Яагаад:** цөмд засаад distribution бүрт дахин засах, overlay-ийн гэрээг (`replaceable-pages.test.mjs`) барих ажил.
- **Хаана:** CI, `docker-compose.yml`, `makefile`, `.gitignore`, `.dockerignore`, `CODEOWNERS`; хувилбар хавтаснаасаа
  гадна юу ч уншихгүйгээр build болно — цөмийн Go эх уншдаг тест `vitest.config.mts`-ийн `coreContract`-оор
  алгасагдана, `/docs` нь `docs/` байхгүй үед хоосон (`generate-docs.mjs --if-source`).
  [DISTRIBUTION.md — Frontend](../docs/DISTRIBUTION.md#frontend).
- **Distribution-д:** цөмийн энэ tag руу ахиулахад `.build/core/frontend` байхгүй болно. Түүнээс өмнө
  overlay хийгдсэн frontend-ээ өөрийн `frontend/` болгон commit хийж, `prepare-core.sh`/`overlay-core.sh`-ийн
  frontend хэсэг, `REPLACES`-ийг устгана. Образын нэр (`ghcr.io/…/nexus/frontend`) өөрчлөгдөөгүй.
- **Шалгасан:** цөмд vitest 673/673, `tsc`, lint, `next build`, `generate-icon-map --check`, Go тест; хувилбарыг
  цөмгүй хавтсанд хуулж vitest 653/653 (гэрээний 5 файл алгасагдав), `next build` амжилттай.
