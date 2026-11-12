### Security — Production орчин `SEED_DEMO_DATA`-тай асахгүй (2026-11-12)

- **Юу:** `ValidateProduction` одоо `SEED_DEMO_DATA` = `true`/`1`/`yes` үед асахаас татгалзана
  (`SEED_DEMO_DATA must not be enabled in production: it creates an administrator with a published
  password`) — `refuseIdentityMocks`-ийн загвараар. `.env.example` үүнийг `false`-оор өгдөг болов.
  `docker-compose.yml` (локал хөгжүүлэлт) өмнөх шигээ өөрөө асаана.
- **Яагаад:** seeder нь `admin@example.com`-ыг энэ репод бичигдсэн нууц үгтэй үүсгэж, хоёр demo
  байгууллагын админ ба үүсгэн байгуулагч (root) болгодог — boot бүрд. Цорын ганц хамгаалалт нь
  opt-in байсан бөгөөд `.env.example` тугийг асаалттай тараадаг байсан тул түүнээс хуулсан production
  `.env` мэдэгдэж буй нэвтрэлттэй асах байв. Хаалттай горимд зөвхөн анхааруулга бичигддэг байсан.
- **Зан үйл өөрчлөгдсөн:** production суулгацын `.env`-д `SEED_DEMO_DATA=true` үлдсэн бол шинэчлэлтийн
  дараа backend **асахгүй**, лог-д дээрх мөр гарна. Засах: мөрийг хасах эсвэл `false` болгох. Өмнө нь
  үүссэн demo бүртгэл өөрөө устахгүй — production дээр байвал нууц үгийг нь солих эсвэл бүртгэлийг
  хаах хэрэгтэй. `.env.example`-ээс хуулсан локал `.env`-тэй `docker compose up` одоо demo бүртгэл
  үүсгэхгүй (compose тэр файлыг уншдаг); хэрэгтэй бол локал `.env`-дээ `SEED_DEMO_DATA=true` тавина.
- **Хаана:** [`production.go`](../backend/internal/platform/config/production.go) (`refuseDemoSeeding`),
  [`.env.example`](../.env.example), [`OPERATIONS.md`](../docs/OPERATIONS.md) «Production орчны асахгүй
  тохиргоонууд». Migration байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...`. Шинэ тест `TestValidateProductionRefusesDemoSeeding`: production-д
  `true`/`1`/`YES` татгалзана, `false`/хоосон/буруу бичсэн утга зөвшөөрөгдөнө, development-д асаалттай
  хэвээр асна.
- **Үлдсэн:** ажиллаж буй суулгацын `.env` өөр репод (proxmox-gerege-net) байгаа тул тэнд туг
  асаалттай эсэхийг шалгаагүй — deploy-ийн өмнө шалгах хэрэгтэй.
