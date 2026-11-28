# Баримт бичиг (docs.*)

Репогийн баримт бичгийг консолын загвараар, нэвтрэлтгүй харуулдаг app — `DOCS_HOST` дээр,
`frontends/classic/src/app/(public)/docs`. Кодоос уншиж бичсэн (2026-10-28) — зорилго биш, одоогийн байдал.

[Баримтын төв](../README.md) · [Ажиллагаа](../OPERATIONS.md) · [Орчуулга](../TRANSLATION.md) ·
[Диаграмм](../DIAGRAMS.md) · [Мониторинг](MONITORING.md) · [Нөөцлөлт](BACKUPS.md)

---

## Юу вэ

1.65.0-д (2026-10-28) нэмэгдсэн. Дата агуулах, нөөцлөлтөөс ялгаатай нь **консолын session ашиглахгүй,
API дуудахгүй**: хуудас бүр build-ийн үед статикаар үүснэ, ажиллаж буй сервер Markdown файл
нээхгүй ([`app/docs/layout.tsx`](../../frontends/classic/src/app/%28public%29/docs/layout.tsx)). Хэн ч нэвтрэлтгүй уншина.

| Хэсэг | Юу |
| --- | --- |
| Нүүр (`/docs`) | Hub: зорилго ба хайлт, баримтын зураглал, дөрвөн хэсгийн карт, сүүлийн гурван хувилбар ([`docs-landing.tsx`](../../frontends/classic/src/features/docs/docs-landing.tsx)) |
| Эхлэх (`/docs/start`) | «Хаанаас эхлэх вэ?» гурван зам, зам бүр гурван баримт дарааллаараа ([`docs-start.tsx`](../../frontends/classic/src/features/docs/docs-start.tsx)) |
| Баримтын сан (`/docs/library`) | Бүх баримт бүлгээр — тайлбар, унших хугацаа ([`docs-library.tsx`](../../frontends/classic/src/features/docs/docs-library.tsx)) |
| Шинэчлэл (`/docs/updates`) | CHANGELOG-ийн сүүлийн хувилбарууд, баримт хэрхэн нийтлэгддэг ([`docs-updates.tsx`](../../frontends/classic/src/features/docs/docs-updates.tsx)) |
| Баримт (`/docs/<slug>`) | Дээд мөр (хайлт ⌘K, хэл, «Засах»), бүлгийн өнгөтэй хажуу цэс, гарчиг ба мета (хугацаа, эх файл, GitHub дээр засах), өмнөх/дараах, идэвхтэй хэсгийг тэмдэглэх «Энэ хуудсанд» |
| Хэсэг бүрийн англи хувилбар | `/docs/en`, `/docs/start/en`, `/docs/library/en`, `/docs/updates/en`. Дөрвөн хуудас нэг frame-тэй ([`docs-site.tsx`](../../frontends/classic/src/features/docs/docs-site.tsx)): дээд мөрөнд хэсгүүд жинхэнэ хуудас болж (`aria-current`), хайлт `/`, хэл, footer; дараагийн хэсэг рүү холбоос |
| Орчуулга (`/docs/<slug>/<lang>`) | Ижил хуудас тэр хэлээр; араб нь RTL |

## Танилцуулга (`/docs/presentations`)

Баримтын хажууд слайд танилцуулгууд (англиар «Presentations»; хуучин `/docs/slides…` хаяг `next.config.ts`-ийн
308-аар энд ирнэ): `/docs/presentations` — галерей, `/docs/presentations/<deck>` — бүтэн
дэлгэцийн deck (1920×1080 тайз, сум/Space/Home/End, F — бүтэн дэлгэц, хаяг `#N` слайдыг хадгална,
«PDF» нь хэвлэх хуудсаар слайд бүрийг тусдаа 16:9 хуудас болгоно, «PPTX» нь
[`to-pptx.ts`](../../frontends/classic/src/features/slides/to-pptx.ts)-ээр засварлах боломжтой PowerPoint
файлыг хөтөч дотор үүсгэнэ — өнгийг deck-ийн CSS хувьсагчаас уншина). Deck бүр өгөгдөл —
[`features/slides/decks/<slug>.ts`](../../frontends/classic/src/features/slides/decks), слайдын төрлүүд
[`types.ts`](../../frontends/classic/src/features/slides/types.ts)-д (cover, statement, cards, steps, stats,
table, flow, layers, split, end). Англи хувилбар нь `decks/en/<slug>.ts` (слайд бүр монголынхтой ижил дараалалтай), хаяг нь `/docs/presentations/en`,
`/docs/presentations/<deck>/en`. Шинэ deck: хоёр хэлний файлаа нэмээд `features/slides/decks.ts`-д бүртгэнэ, өнгийг
`tones.css`-ийн `[data-deck="<slug>"]`-д (галерейн карт ба слайд хоёул ашиглана). Тоо, нэр бүр баримтаас — баримт өөрчлөгдвөл deck-ийг дагуулж засна.

## Тохиргоо

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `DOCS_HOST` | frontend — [`proxy.ts`](../../frontends/classic/src/proxy.ts) | анхдагчгүй; local-д `docs.localhost` (`docker-compose.yml`, `makefile`) | App-ийн хост |
| `SERVICE_URL_DOCS` | frontend ([`features/site/services-data.ts`](../../frontends/classic/src/features/site/services-data.ts)) | хоосон | Платформын нүүрэнд үйлчилгээний карт; хоосон бол зурагдахгүй |

`ALLOWED_ORIGINS`, `CONTROL_PLANE_HOST` хэрэггүй — app консолын API руу хүрэхгүй, CSP-ийн
`connect-src`-д ч консолын хост нэмэгдэхгүй.

## Хост

`consoleAppHostDecision(…, "/docs")` ([`lib/controlPlaneHost.mjs`](../../frontends/classic/src/shell/control-plane-host.mjs)):

| Нөхцөл | Хариу |
| --- | --- |
| Docs хост, `/` | 308 → `/docs` |
| Docs хост, `/docs/*` эсвэл `/brand/*` | зөвшөөрнө |
| Docs хост, өөр зам | 404 |
| Өөр хост, `/docs/*` (`DOCS_HOST` тохируулсан үед) | 404 |
| `DOCS_HOST` хоосон | proxy шийдэхгүй |

Анхаар: дата агуулах ба нөөцлөлтийн layout `lib/consoleApp.ts`-оор хостоо дахин шалгаж,
тохируулаагүй production-д 404 өгдөг. Docs-ийн layout тийм шалгалтгүй — `DOCS_HOST` хоосон бол
`/docs` нь платформын аль ч хост дээр (жишээ нь үндсэн хост) нээгдэнэ. Нийтийн баримт тул энэ нь
нууц задруулах биш, гэхдээ тусдаа хост хүсвэл хувьсагчийг тавина.

`/docs` нь `isPublicPath`-д ([`lib/publicRoutes.ts`](../../frontends/classic/src/shell/public-routes.ts)) байгаа тул
workspace-ийн shell нэвтрэлт шаардахгүй, өөрийн rail-аар ороохгүй — app өөрийн frame-ээ
(`components/docs/DocsShell`) зурна.

## Агуулга хаанаас ирдэг

```text
репогийн Markdown (docs/ …)
        │   docs/mkdocs/pages.mjs  — нийтлэх хуудсын ганц жагсаалт
        ▼
frontends/classic/scripts/generate-docs.mjs
        ▼
frontends/classic/content/docs/            (gitignore)
  manifest.json                   — pages[], releases[]
  <slug>.md, <slug>.<lang>.md
        ▼
lib/docs.ts → app/docs/*          (build-ийн үед статик HTML)
```

- `generate-docs.mjs` нь `npm run build` ба `npm run dev`-ийн өмнө (`prebuild`/`predev`), CI-д image
  build-ийн өмнө ажиллана — хуудсууд `frontends/classic/`-ээс гадуур байдаг тул image-ийн context руу урьдчилан
  бэлдэнэ ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)).
- Баримт хоорондын холбоос `/docs/<slug>` болно; `pages.mjs`-д ороогүй файл руу заасан холбоос
  GitHub руу.
- `next.config.ts`-ийн `outputFileTracingIncludes: { "/docs/**": ["./content/docs/**"] }` —
  ажиллах үед бүтээгддэг зам tracer-т харагдахгүй тул нэрлэж өгсөн; үгүй бол standalone-д агуулга
  орохгүй.
- `manifest.json`-ийн хуудас бүр: `slug`, `title`, `group`, `src`, `translations[]` (`lang`, `title`,
  `rtl`, `src`), `description`, `minutes`. Цэсний бүлгийн дараалал манифестийн дарааллаар
  (`docsNav`). `releases` нь CHANGELOG-аас (`docsReleases`).

## Хэрхэн зурдаг

[`lib/docs.ts`](../../frontends/classic/src/features/docs/docs.ts) — `renderDoc(slug, lang?)`, `marked` (GFM):

- **Гарчиг.** Эхний `#` хасагдана — нийтлэлийн толгой түүнийг бүлэг, мета мөртэй хамт зурна. `##`,
  `###` нь «Энэ хуудсанд» жагсаалтад орно.
- **Anchor нь GitHub-ийнх** (`slugger`): жижиг үсэг, цэг таслал хасна (ямар ч бичгийн үсэг үлдэнэ),
  зай → `-`, давтагдвал дугаар. Репод зориулж бичсэн `#харагдацыг-тохируулах-theme` энд ч ижил
  газар хүрнэ.
- **GitHub-ийн чимэг хасагдана:** хэлний тугны мөр (`flag-xx.png`) ба badge-ийн мөр — нийтлэлийн
  толгой тэдгээрийг өөрөө харуулдаг.
- **Mermaid.** ` ```mermaid ` блок `<pre class="mermaid">` болж үлдэнэ, хөтөч дээр
  `components/docs/Mermaid` консолын өнгөөр (light/dark) зурна. Mermaid зөвхөн диаграмтай хуудсанд
  ачаалагдана. GitHub ижил блокыг зурдаг тул файл хоёр газар ижил уншигдана.
- **Гадаад холбоос** (`http(s):`) шинэ tab-д, `noopener noreferrer`.
- **Sanitizer байхгүй** — зориуд: Markdown-ын raw HTML (хэлний мөр, туг) хадгалагдана, агуулга нь
  зөвхөн репогийнх, хэний ч оролт биш.

### Статик хуудас ба 404

`app/docs/[slug]/page.tsx` нь `generateStaticParams`-аар манифестийн хуудас бүрийг үүсгэнэ,
`dynamicParams = false` — манифестэд байхгүй slug 404.

### Орчуулгагүй хэл (1.65.1)

`app/docs/[slug]/[lang]/page.tsx` нь **хуудас бүр × сайтад байгаа хэл бүр**-ийг урьдчилан
үүсгэнэ. Тухайн хуудас тэр хэлээр орчуулагдаагүй бол 404 биш `permanentRedirect` (308) →
`/docs/<slug>` (монгол эх). Шалтгаан: хуучин MkDocs сайт хуудас бүрийг хэл бүрийн дор үйлчилдэг
байсан (`/en/identity/`), edge тэр хаягуудыг энд илгээдэг — жишээ нь `/docs/identity/en`.

## Статик MkDocs сайттай харьцаа

- Статик MkDocs сайт энэ репод байхгүй: түүнийг барьж байршуулдаг байсан скриптүүд
  (`docs/mkdocs/stage.mjs`, `deploy.sh`) репо шилжихэд (2026-10-29) ирээгүй.
  [Ажиллагаа](../OPERATIONS.md#үйлчилгээний-хаягууд)-нд нэрлэсэн `docs.nexus.gerege.net` нь энэ
  docs app (2026-11-12-нд хариуг нь уншиж шалгасан).
- `docs/mkdocs/pages.mjs` нь нэрээ хадгалсан ч одоо зөвхөн `generate-docs.mjs`-ийн эх —
  нийтлэх хуудсын **ганц жагсаалт**. Хуудас нэмэх, хасах нь нэг газар.
- Docs app нь Markdown-ыг консолын загвараар, хайлт, орчуулгын товч, Mermaid-тэй харуулна;
  хуучин MkDocs хэлний хаягууд docs app руу ирвэл дээрх 308 тэднийг барина.

## Хуудас нэмэх

1. Markdown-аа бичнэ (`docs/X.md`), энэ хавтасны бусад баримтын хэв маягаар. Баримт хоорондоо
   эх файлын харьцангуй замаар холбогдоно (`../OPERATIONS.md`), код руу мөн адил
   (`../../backend/…`) — app нь баримтын холбоосыг `/docs/<slug>`, бусдыг GitHub болгоно.
2. `docs/mkdocs/pages.mjs`-д бүлэгт нь нэмнэ. Ороогүй файл app-д хуудас болохгүй, түүн рүү заасан
   холбоос GitHub руу явна.
3. Орчуулга нь manifest-д `translations[]` болж, `<slug>.<lang>.md` файлаар бэлдэгдэнэ. Орчуулга заавал биш — байхгүй хэл монгол эх рүү шилжинэ
   ([Орчуулга](../TRANSLATION.md)).
4. Шалгана:

   ```sh
   make dev-frontend            # predev → generate-docs.mjs; DOCS_HOST=docs.localhost
   # http://docs.localhost:3000/docs/<slug>
   ```

   Гарчгийн anchor, Mermaid, холбоос, хажуу цэсний бүлгийг хөтчөөр харна.
5. Commit-д `frontends/classic/content/docs` орохгүй (gitignore) — CI image build-ийн өмнө дахин бэлдэнэ.

## Ажиллахгүй үед

| Шинж | Шалтгаан |
| --- | --- |
| `next build` / `next dev` уншиж чадахгүй, `manifest.json` олдсонгүй | `generate-docs.mjs` ажиллаагүй — `npm run build`/`dev`-ээр ажиллуулбал өмнө нь ажиллана |
| Production image-д `/docs/*` хоосон эсвэл алдаатай | CI-д generate алхам алгасагдсан эсвэл `outputFileTracingIncludes` өөрчлөгдсөн |
| Шинэ баримт `/docs/<slug>` дээр 404 | `pages.mjs`-д ороогүй (`dynamicParams = false`) |
| Баримт доторх холбоос GitHub руу явна | Зорилтот файл `pages.mjs`-д байхгүй |
| `docs.<домэйн>/api/…` 404 | Зориуд — docs хост `/docs` ба `/brand`-аас өөрийг үйлчлэхгүй |
