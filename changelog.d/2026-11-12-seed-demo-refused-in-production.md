### Security — Production орчинд `SEED_DEMO_DATA` үл хэрэгсэгдэнэ (2026-11-12)

- **Юу:** прод-д туг үл хэрэгсэгдэж, ERROR лог бичнэ. `config.SeedingEnabled()` production орчинд
  `SEED_DEMO_DATA` = `true`/`1`/`yes` байсан ч `false` буцаана — demo бүртгэл үүсэхгүй, backend хэвийн
  асна. Асах үед нэг удаа `ERROR` мөр гарна (`SEED_DEMO_DATA refused in production; the demo account
  is not created`) — `MockEnabled`-ийн загвараар. `.env.example` тугийг `false`-оор өгдөг болов.
  `docker-compose.yml` (локал хөгжүүлэлт) өмнөх шигээ өөрөө асаана.
- **Яагаад:** seeder нь `admin@example.com`-ыг энэ репод бичигдсэн нууц үгтэй үүсгэж, хоёр demo
  байгууллагын админ ба үүсгэн байгуулагч (root) болгодог — boot бүрд. Цорын ганц хамгаалалт нь
  opt-in байсан бөгөөд `.env.example` тугийг асаалттай тараадаг байсан тул түүнээс хуулсан production
  `.env` мэдэгдэж буй нэвтрэлттэй асах байв. Хаалттай горимд зөвхөн анхааруулга бичигддэг байсан.
- **Зан үйл өөрчлөгдсөн:** production суулгацын `.env`-д `SEED_DEMO_DATA=true` үлдсэн бол шинэчлэлтийн
  дараа backend асна, гэхдээ туг үл хэрэгсэгдэж demo бүртгэл үүсэхгүй, лог-д дээрх `ERROR` мөр гарна.
  Засах: мөрийг хасах эсвэл `false` болгох. Өмнө нь үүссэн demo бүртгэл өөрөө устахгүй — production
  дээр байвал нууц үгийг нь солих эсвэл бүртгэлийг хаах хэрэгтэй. `.env.example`-ээс хуулсан локал
  `.env`-тэй `docker compose up` одоо demo бүртгэл үүсгэхгүй (compose тэр файлыг уншдаг); хэрэгтэй бол
  локал `.env`-дээ `SEED_DEMO_DATA=true` тавина.
- **Хаана:** [`mock.go`](../backend/internal/platform/config/mock.go) (`SeedingEnabled` — тугийг уншдаг
  ганц газар), [`production.go`](../backend/internal/platform/config/production.go)
  (`reportRefusedDemoSeeding`), [`.env.example`](../.env.example). Migration байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** PR-ийн CI. Тестүүд `TestProductionStartsWithoutTheDemoAccountItAskedFor`
  (production-д `true`/`1`/`YES` үед асна, `ERROR` бичнэ, seed хийхгүй) ба
  `TestTheDemoAccountIsSeededOnlyOutsideProduction` (development/test-д туг асаалттай үед л seed).
- **Үлдсэн:** [`OPERATIONS.md`](../docs/OPERATIONS.md) «Production орчны асахгүй тохиргоонууд»
  жагсаалтад `SEED_DEMO_DATA` «асахгүй» гэж бичигдсэн хэвээр — мэдлэгийн багцыг дахин үүсгэхтэй хамт
  засна.
