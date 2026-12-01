# Modern frontend — цөмийн үндсэн UI

Шийдвэр (эзэн, 2026-12-01): одоо байгаа frontend нь **classic** нэрээр хажууд үлдэнэ (`frontends/classic/`), шинэ
үндсэн UI нь **modern** (`frontends/modern/`) — esign-platform-ийн UI-г бүхлээр нь авч, Nexus-ийн өөрийн дизайнд
(брэнд өнгө, үсэг) тохируулсан хувилбар. Зарчмыг нь яг хуулна. nexus.gerege.net modern-ийг үйлчилнэ; classic CI-д
шалгагдсаар (`Frontend Build (classic)`), distribution хүсвэл түүнийг хуулж авч болно ([frontends/README.md](../frontends/README.md)).

Хоёуланг нь нэг хост дээр үйлчлэх суулгац (`UI_SWITCH=true`, хоёр frontend-д) хүнд сонголт өгнө: «Харагдах байдал» →
«Загвар»-ын «Интерфейс: Modern · Classic» нь `nexus_ui` cookie тавьж хуудсаа дахин ачаална; edge тэр cookie-гоор
classic (`frontend-classic` image) эсвэл modern руу илгээнэ — хаяг, нэвтрэлт хэвээр. nexus.gerege.net ингэж ажиллана.

## Төлөвлөгөө

| # | Юу | Төлөв |
| --- | --- | --- |
| 1 | **Суурь.** classic-ийг `frontends/modern/` руу хуулж, esign-ийн shadcn/ui давхаргыг (`src/components/ui/`, `src/lib/utils.ts`, `components.json`) авчирсан; 260 файлын `@gerege-systems/ui` import-ийг `@/components/ui/<файл>` болгосон, сангаа устгасан; theme нь shadcn-ий хувьсагч (`--primary` = Nexus индиго), токен нэг файлд (`src/app/tokens.css`); CI хоёр frontend-ийг шалгаж, image, `make`, compose modern-аас | **хийгдсэн** |
| 2 | **Маягт.** Маягт бүр `Field` стандартаар (доорх «Маягт»), маягт доторх сонголт бүр `Combobox`; `Select` зөвхөн хүснэгтийн мөр, хэрэгслийн мөрөнд ≤4 сонголттой; урт дэлгэцүүд хажуугийн файлд хуваагдсан | **хийгдсэн** |
| 3 | **Хүрээ.** esign-ийн хэлбэр гурван хүрээнд — хүний самбар (`portals/me/board`), байгууллагын shell (`shell/layout`), консол (`portals/admin/console`): дэвсгэр `--c-ground`; дээд мөр дэвсгэр дээрээ, газрууд нэг pill-д (нээлттэй нь брэнд өнгөөр), баруунд дугуй товч ба царай; цэс · ажлын талбар · баруун багана тус бүр 24px булантай цагаан самбар (`app/modern-frame.css`, `shared/frame-panels.ts`); цэсний мөр карт (дүрс хавтан дээр, нээлттэй нь хар хүрээтэй); гарчиг хар; утсанд доор дүрс + нэртэй таб; мессенжер ч самбараар; голын агуулга самбарынхаа өргөнөөр (`@container`) | **хийгдсэн** |
| 4 | **Drill-down-ыг арилгах.** Цөмд drill-down нь консолд л байсан: байгууллага (`/cp/tenants/[id]`, түүний хэрэглээ `…/usage`) ба хүн (`/cp/people/[id]`) одоо жагсаалтынхаа хажууд голд нээгдэнэ (`app/cp/{tenants,people}/[id]/layout.tsx`, `portals/admin/console/pick-list.tsx` — карт мөр, төлөвийн цэг); байгууллагын «Тойм · Хэрэглээ» нь самбар доторх таб (`picked-tabs.tsx`); «Жагсаалт руу» буцах холбоос, «Хэрэглээ» товч устсан | **хийгдсэн** |
| 5 | **e-ID апп руу шууд үсрэх** (доорх дүрэм): `src/shared/eid-app.ts` (`openEidApp`, `eidAppHref`), `public/eid-login.js` (`appHref`); нэвтрэх (`features/auth/eid-login.tsx`) ба PDF зурах (`features/esign/sign-form.tsx`) түүгээр; `tests/eid-app.test.ts`, `tests/no-app-jump.test.mjs` хамгаална | **хийгдсэн** |
| 6 | **«Нүүр» ба «Тайлан ба мониторинг».** «Нүүр» нь esign-ийн desk (`shared/desk.tsx`; хүнийх `portals/me/home/desk-me.tsx`, байгууллагынх `portals/org/organisation/desk-org.tsx`): зүүнд «Таны ээлж» (хүсэлт, тохируулах алхам — цэгтэй карт), голд нэг өгүүлбэр ба баримт, баруунд «Одоо» ба ганц гол товч; хэвийн бүхэн «Бусад бүгд хэвийн · N». Дээд мөрний 📊 нь «Тайлан ба мониторинг» (`features/monitoring/reports-home.tsx`): шууд мониторингийн хар картууд (Grafana), тайлангийн цагаан картууд — «Нээх» нэг popup-д. Чат ба AI доод нэг мөрөнд (`features/messages/talk-line.tsx`); «Тохиргоо» дээд мөрний ⚙ | **хийгдсэн** |
| 7 | **Хөгжүүлэгчийн сайт** (developer.<домэйн>) esign-ийн «зорилгоор» консол: зүүнд «Юу хийх вэ?» — «Nexus дээр апп бүтээх» (`/dev/build`), «{brand}-аар нэвтрүүлэх» (`/dev/login`: OAuth2/OIDC клиент, машины түлхүүр, буцах хаяг, scope, JWKS, хэрэглээ), «e-ID-г шууд ашиглах» (`/dev/eid`: CA өргөдөл), төлөвтэй; «Лавлах» (`/dev/docs`); голд код ба үр дүн, баруунд алхмын самбар ганц гол товчтой (`features/dev/console-frame.tsx`, `step-panel.tsx`, `goal-*.tsx`). Хонх, ажлын талбар, бүртгэл дээд мөрний popup; хуучин хаягууд `next.config.ts`-ээр шилжинэ | **хийгдсэн** |
| 8 | **Консол гурван газар** (esign-ийн консол, c1–c7, cm1): дээд мөрөнд «Анхаарах» (шийдвэр ба асуудал нэг жагсаалтад, улаан нь эхэнд, хэвийн нь «Бусад бүгд хэвийн · N»), «Байгууллага, хүн» (сегмент, сонгосон нь голд, «Дотор нь орж харах» ба «Бусад»), «Тохиргоо» («Платформ», «Хэрэглэгчдэд хүрэх»); нэг хайлт, царайн цэсэнд «Миний бүртгэл». Цөмийн цэсийн мөрүүд хаягаараа газарт (`portals/admin/console/places/`); аюултай үйлдэл шалтгаантай нэг popup; эрхгүй зүйл харагдахгүй (`capabilities.ts`); хуучин хаяг бүр шинэ газар руу (`next.config.ts`) | **хийгдсэн** |

Үе шат бүр тусдаа PR; classic-д хүрэхгүй.

## Дэлгэцийн дүрэм (esign-platform-оос, заавал)

Шинэ дэлгэц хийх, байгааг өөрчлөх бүрд баримтална.

0. **Гол дэлгэц бүр гурван самбартай:** зүүнд жагсаалт / сонголт, голд сонгосон зүйл өөрөө, баруунд одоо анхаарах,
   хийх зүйл. Сонголт голд нээгдэнэ — popup аль болох байхгүй.
1. **Бүгдийг нэг дэлгэцэд.** Шинэ хуудас нээхээс өмнө «энэ дэлгэцийн аль самбарт багтах вэ» гэж асууна.
2. **Багтахгүй бол дээд зурвасын таб.** Зайлшгүй тусдаа дэлгэц бол дээд зурваст таб нэмж бүтэн дэлгэц хийнэ.
   Дэлгэц доторх ангилал нь самбар доторх таб.
3. **Drill-down байхгүй.** «‹ Буцах» товчтой хуудас, жагсаалтаас нээгддэг дэд хуудас хийхгүй. **Жижиг цэс биш,
   хавтан:** нэмэлт зүйлсийг баруун самбарт хавтан (нэр + нэг мөр тайлбар, эсвэл нэг тоо) болгоно.
4. **Зайлшгүйг popup-аар:** үг бичих маягт, баталгаажуулах асуулт, төлбөрийн QR.
5. **Popup ч drill-гүй.** Нэг цонх — нэг ажил — нэг товч; цонхноос цонх нээхгүй.
6. **Энгийн хүн ойлгохоор.** Үг богино; товч нь үйлдлээ нэрлэнэ. Нэг үйлдэл нэг л газар; давхардсан дэлгэцийг устгана.
   Буцаах боломжгүй үйлдлийг хөтчийн цонхоор биш, товч дээр нь асууна.
7. **Функц хаяхгүй.** Дүрэмд нийцүүлэхийн тулд функцийг хасахгүй — самбар, «Бусад», эсвэл цонхонд байр олгоно.
8. **Жижгийг нэгтгэнэ.** Бараг хоосон хэсэгт өөрийн дэлгэц өгөхгүй, нэг хэсэгт бүлэглэнэ.

**Утас:** нэг багана; брэнд өнгийн дээд мөр, хөвдөг таб; товч 48px (`tokens.css`).

## e-ID апп нээх дүрэм

«eID апп руу шууд үсэрнэ. Тэгээд заавал хаанаас үсэрсэн тэндээ буцаж ирнэ.» Нэвтрэх, гарын үсэг зурах, дахин илгээх
даралт утсан дээр хүсэлтээ авмагцаа e-ID апп руу шууд үсэрнэ — хоёр дахь даралт, завсрын хуудас байхгүй; дуусмагц
яг гарсан хуудас руугаа буцна. Үсрэлт ганц замаар (`openEidApp`); CA-ийн түүхий `ca.eidmongolia.mn/dl` холбоос руу
хэзээ ч очихгүй (iPhone-ийн Chrome «Allow / Don't allow» цонх гаргадаг).

## Маягт

Талбар бүр `@/components/ui/field`:

```tsx
<Field data-invalid={error ? true : undefined}>
  <FieldLabel htmlFor={id}>Нэр</FieldLabel>
  <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
  <FieldDescription>Тайлбар.</FieldDescription>
  <FieldError id={`${id}-error`}>{error}</FieldError>
</Field>
```

- Шошго дээр, зүүн тийш; удирдлага бүтэн өргөн, нэг өндөр. Бүлэг нь `FieldSet` + `FieldLegend`, хүрээгүй.
- Field дотор Input, Textarea, Combobox-д `label`/`helperText`/`error` өгөхгүй.
- Сонголт бүр `Combobox`; `Select` зөвхөн хэрэгслийн мөр, хүснэгтийн мөрөнд ≤4 сонголттой.
- Удирдлагад өөрийн хүрээ, ring, өнгө байхгүй; алдаа `aria-invalid`-ээр улаан.

## Компонент

Бүгд `src/components/ui/`-д, shadcn new-york-v4 бүтэцтэй (React 19 `ref` prop, `data-slot`, `cva`, `radix-ui`,
`lucide`), API нь хуучин сангийнх тул import солиход л шилжсэн:

| Сангийн export | Файл |
| --- | --- |
| `cn` | `@/lib/utils` |
| `Button`, `IconButton`, `Spinner`, `Badge`, `Alert`, `Card…`, `Skeleton`, `Input`, `Textarea`, `Checkbox`, `Switch`, `Progress`, `Separator`, `Label` | ижил нэртэй файл (`button`, `icon-button`…) |
| `Dialog…`, `ConfirmationDialog`, `Sheet…`, `Popover…`, `Tooltip…`, `DropdownMenu…`, `Command…` | `dialog`, `confirmation-dialog`, `sheet`, `popover`, `tooltip`, `dropdown-menu`, `command` |
| `Select…`, `Combobox`, `Autocomplete`, `RadioGroup`/`RadioItem`, `Field…` | `select`, `combobox`, `autocomplete`, `radio-group`, `field` |
| `Table…`, `Tabs…`, `Pagination`, `Stepper`, `TopNav`, `Sidebar…`, `EmptyState`, `ErrorState`, `RelativeTime`, `LineChart`, `toast`/`Toaster` | `table`, `tabs`, `pagination`, `stepper`, `top-nav`, `sidebar`, `empty-state`, `error-state`, `relative-time`, `line-chart`, `toast` |

Компонентын үгс (aria-label, «Хаах») `src/components/ui/strings.ts`-д; provider байхгүй.

## Өнгө, үсэг

- `src/app/tokens.css` — үсэг 12/14/16/20/32, жин 500/700/800, Manrope (Ө Ү-тэй, cyrillic-ext); брэнд `--c-brand`
  (Nexus индиго `hsl(238 50% 49%)`, харанхуйд `hsl(238 60% 67%)`); товч, талбар 44 (утсанд 48); булан 12/16/24; зай 4–32.
- `src/components/ui/theme.css` — shadcn-ий хувьсагч (neutral, oklch); `--primary`, `--ring` = `--c-brand`.
  `--accent` нь shadcn-ий hover өнгө боллоо; брэнд нь `--primary` (хуучин `var(--accent)` бүр `--primary` болсон).
- Distribution өнгөө `BRAND_THEME_CSS` / `BRAND_THEME_ACCENT`-ээр солино, дэлгэцэнд биш.
