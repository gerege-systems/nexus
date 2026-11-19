# Gerege Nexus

[![CI](https://github.com/gerege-systems/nexus/actions/workflows/ci.yml/badge.svg)](https://github.com/gerege-systems/nexus/actions/workflows/ci.yml)
[![Security](https://github.com/gerege-systems/nexus/actions/workflows/security.yml/badge.svg)](https://github.com/gerege-systems/nexus/actions/workflows/security.yml)
[![Native clients](https://github.com/gerege-systems/nexus/actions/workflows/native-clients.yml/badge.svg)](https://github.com/gerege-systems/nexus/actions/workflows/native-clients.yml)

Gerege Nexus нь Gerege Eco System-ийн байгууллага, үйлчилгээ, хэрэглэгчийг нэгтгэх **хаалттай суурь
платформ**. Байгууллага бүр өөрийн ажлын орон зайтай, иргэн өөрийн орон зайтай, оператор тусдаа
консолтой; гурвуулаа нэг бинараас, өөр өөрийн эрх ба өгөгдлийн хилтэйгээр үйлчилнэ. Зөвхөн эрх
олгосон хэрэглэгч e-ID-ээр нэвтэрнэ.

Энэ репо бол **цэвэр цөм**: өөрөө нэг ч бизнес апп авч явахгүй. Апп өөрийн репод `pkg/nexus`-ээр
бичигдэж, distribution репод Go module хэлбэрээр эсвэл App Store-ийн багцаар нэмэгдэнэ
([дүрэм](docs/APPS.md)).

| | |
| --- | --- |
| Суулгац | <https://nexus.gerege.net> — `main`-ийн CI-аас автоматаар ([Ажиллагаа](docs/OPERATIONS.md)) |
| Баримт | [docs/README.md](docs/README.md) — кодоос уншиж бичсэн индекс |
| Өөрчлөлтийн түүх | [CHANGELOG.md](CHANGELOG.md); 1.82.0 хүртэлх нь `gerege-systems/nexus-gerege-private` (archive) |
| Хөгжүүлэлтийн журам | [DEVELOPMENT.md](DEVELOPMENT.md) · [SECURITY.md](SECURITY.md) |

## Юунаас бүтдэг

| Хэсэг | Технологи | Юу хийдэг |
| --- | --- | --- |
| Backend | Go 1.26, PostgreSQL 16, Redis 7 | Нэг бинарь, гурван урсгал: ажлын орон зай (`/api/v1`), хүн (`/me`), оператор (`/api/platform/v1`). Урсгал бүр өгөгдлийн санд өөрийн role-оор хүрч, мөрийг RLS шүүнэ |
| Вэб | Next.js 16, React 19 | Ажлын орон зай, хүний орон зай, операторын консол (`admin.*`), консолын аппууд, баримт |
| Native клиент | SwiftUI, WinUI 3, Kotlin | macOS, Windows, iOS/iPadOS, Android — вэб shell-тэй [bridge гэрээгээр](docs/SHELL_CONTRACT.md) ярилцана |
| Апп загвар | `pkg/nexus`, каталог | Апп эрхээ платформд даалгаж, өөрийн schema-тай ирнэ; гарын үсэгтэй каталогоос суулгана |
| Гадаад систем | e-ID Mongolia, Gerege eSign (HSM), Gerege API Gateway, AI, мэйл/push | Нэвтрэлт, PDF гарын үсэг, байгууллага/хүний лавлагаа ([жагсаалт](docs/systems/README.md)) |

Давхарга, schema, тусгаарлалтын тайлбар: [Архитектур](docs/ARCHITECTURE.md) ·
[Диаграмм](docs/DIAGRAMS.md) · [Танилт ба эрх](docs/IDENTITY.md).

## Репогийн бүтэц

```text
backend/
  cmd/          binary-ууд: api, migrate, operator-bootstrap, package-runner, publish-catalog, …
  internal/     platform/ (цөм), workspace/ (ажлын урсгал), console/ (операторын урсгал), server/
  pkg/          distribution-ийн SDK: nexus, host, catalog, appsdk, migrate, nexustest
  db/migrations/
frontends/      frontend-ийн хувилбарууд; classic/ = Next.js (src/app, src/features, src/shared, src/shell, tests) — frontends/README.md
native-apps/    desktop/ (macos, windows), mobile/ (ios, android), shared/ (хуваалцсан гэрээ), teams/
catalog/        цөмийн каталог, manifest, chronicle
brand/          суулгацын бичвэр ба зураг (frontend контейнерт /brand болж mount хийгдэнэ)
changelog.d/    гаргаагүй өөрчлөлтийн фрагментууд — нэг өөрчлөлт, нэг файл
deploy/         Dockerfile
docs/           баримт (монгол)
scripts/        CI-ийн шалгалтууд
```

## Ажиллуулах

### Урьдчилсан шаардлага

- Docker Compose, эсвэл
- Go 1.26+, Node.js 22 (CI-ийн хувилбар), PostgreSQL 16+

### Docker Compose

```bash
docker compose up -d
docker compose ps
```

Compose нь PostgreSQL, Redis, нэг удаагийн migration, backend, frontend
асаана. Дараах хаягуудыг ашиглана:

- Tenant web: <http://nexus.localhost:3000>
- Control plane web: <http://admin.nexus.localhost:3000>
- API health: <http://localhost:8080/health>

Development demo account:

| Талбар | Утга |
| --- | --- |
| И-мэйл | `admin@example.com` |
| Нууц үг | `Password123!` |
| Tenant | `Demo Corporation` (`demo`) |

`SEED_DEMO_DATA` нь ямар ч орчинд анхдагчаар унтраалттай: explicit `true`
өгөөгүй бол demo account үүсэхгүй, production-д (`ENVIRONMENT` нь `development`/`test` биш) `true` ч
үйлчлэхгүй. `docker-compose.yml` (local хөгжүүлэлт) үүнийг
өөрөө асаадаг.

### Гараар

Эхлээд PostgreSQL (шаардвал Redis)-ийг асаагаад:

```bash
cd backend
go mod download
DATABASE_URL="postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable" \
  go run ./cmd/migrate up

ENVIRONMENT=development \
DATABASE_URL="postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable" \
PUBLIC_ORIGIN=http://nexus.localhost:3000 \
ALLOWED_ORIGINS=http://nexus.localhost:3000,http://admin.nexus.localhost:3000 \
CONTROL_PLANE_HOST=admin.nexus.localhost \
  go run ./cmd/api
```

API-д `DATABASE_URL`-ийн анхдагч утга байхгүй — тавиагүй бол асахгүй. Дээрх нь локал superuser;
API-г эрхгүй `gerege_nexus_api` role-оор ажиллуулах алхмыг [`.env.example`](.env.example)-ээс
үзнэ.

`ENVIRONMENT=development` заавал: тавиагүй эсвэл танигдаагүй утгыг backend production
гэж уншиж, HTTP `PUBLIC_ORIGIN`-тай асахаас татгалзана
([`docs/OPERATIONS.md`](docs/OPERATIONS.md#environment-хувьсагч)).

Өөр terminal-д:

```bash
cd frontends/classic
npm ci
CONTROL_PLANE_HOST=admin.nexus.localhost \
NEXT_PUBLIC_API_URL=http://nexus.localhost:8080/api/v1 \
NEXT_PUBLIC_CONTROL_PLANE_API_URL=http://admin.nexus.localhost:8080/api/platform/v1 \
  npm run dev
```

Production тохиргоог README-гээс таахгүй. Бүрэн хувьсагч ба аюулгүй default-ыг
[`.env.example`](.env.example), ажиллаж буй суулгацын тохиргоог
[proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net) (`stack/nexus`), анхны tenant/operator
үүсгэх алхмыг [`docs/OPERATIONS.md`](docs/OPERATIONS.md)-ээс дагана.

## Тест

```bash
cd backend
go test ./...
go vet ./...

cd ../frontends/classic
npm ci
npm test
npm run lint
npm run build
```

CI нь үүн дээр migration-backed race test, API/route boundary, PWA, host,
translation-gap report, Docker build, `govulncheck`, `gosec` болон native client
build нэмнэ. Яг ажилладаг командуудыг [`.github/workflows/ci.yml`](.github/workflows/ci.yml),
[`security.yml`](.github/workflows/security.yml),
[`native-clients.yml`](.github/workflows/native-clients.yml)-ээс үзнэ үү.

## Хувь нэмэр

- Код, кодын тайлбар, commit-ийн гарчиг англиар; баримт (`docs/`, README, CHANGELOG) монголоор.
- Өөрчлөлт бүр `changelog.d/<YYYY-MM-DD>-<сэдэв>.md` фрагменттэй ирнэ —
  `CHANGELOG.md`-ийн `[Unreleased]`-д шууд бичихгүй ([changelog.d/README.md](changelog.d/README.md)).
- Салбар, PR, release-ийн дараалал: [DEVELOPMENT.md](DEVELOPMENT.md).
- Эмзэг асуудлыг issue-ээр биш, [SECURITY.md](SECURITY.md)-ийн замаар мэдээлнэ.
