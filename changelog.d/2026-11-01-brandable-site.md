### Added — Нүүр хуудас дахин суулгац бүрийн брэндийг дагана (2026-11-01)

- 1.101-ийн шинэ загвар нэр, лого, өнгө, текстийг кодонд бичсэн байсан тул distribution-ууд нүүр
  хуудсаа өөрчлөх чадвараа алдсан байв. Одоо шинэ загвар дээр буцаж ирлээ:
  - Нэр, лого, өнгө — `BRAND_NAME`, `BRAND_LOGO_URL`, `BRAND_THEME_COLOR` (header, footer, нүүр,
    `/login`, дэлгэрэнгүй хуудасны гарчиг).
  - Текст — `brand/copy.json`-ийн `website.*` түлхүүрүүд (5 хэлний орчуулгатай буцаж ирсэн),
    `/login`-д `auth.frame.*`. Хуучин `website.view.hero_*` нэрс ч уншигдана; хоосон утга нь тэр мөрийг нуух.
  - Хэсгүүд — `LANDING_SECTIONS`: hero, flow, services, audiences, explore, capabilities, showcase,
    technology, architecture, platform, trust, proof, faq, cta. Хоосон бол загварын өөрийн нүүр.
  - `LANDING_STOREFRONT` (App Store-ийн каталог), `LANDING_MEDIA_FILE` (зураг), `SERVICE_URL_*`
    (үйлчилгээний картууд, footer-ийн хаягууд).
  - Платформын 8 дэлгэрэнгүй хуудас зөвхөн `LANDING_SECTIONS` тохируулаагүй суулгацын цэсэнд гарна;
    бусад суулгацын цэс өөрийн хэсгүүд рүү үсэрнэ.
- Distribution-уудын одоогийн тохиргоо засваргүй ажиллана: contract-mn ба power-grid-mn-ийн бодит
  `copy.json`-оор шалгасан. Түлхүүрийн хүснэгт: [brand/README.md](../brand/README.md).
- `SERVICE_URL_*`-ийн баримтыг буцааж оруулсан. Код: `frontend/src/features/site/` (`landing.ts`,
  `site-shell.tsx`, `copy.ts`, `kit.tsx`, `sections/`). Шалгалт: `tests/site-landing.test.ts`,
  `tests/landing-media.test.ts`.
