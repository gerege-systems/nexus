# Gerege Nexus

[![CI](https://github.com/gerege-systems/nexus/actions/workflows/ci.yml/badge.svg)](https://github.com/gerege-systems/nexus/actions/workflows/ci.yml)

Gerege Nexus нь Gerege Eco System-ийн байгууллага, үйлчилгээ, хэрэглэгчийг нэгтгэх хаалттай
платформ: Go backend, Next.js вэб, PostgreSQL, операторын консол, native клиентүүд. Бизнес аппуудыг
distribution репо Go module эсвэл App Store-ийн багц хэлбэрээр нэмдэг; энэ цөм өөрөө бизнес апп
авч явахгүй. Зөвхөн эрх олгосон хэрэглэгч eID-ээр нэвтэрнэ.

1.82.0 хүртэлх түүх: `gerege-systems/nexus-gerege-private` (archive).

## Репогийн бүтэц

```text
backend/        Go: cmd/ (binary-ууд), internal/ (kernel, workspace, operator, person),
                pkg/ (distribution-ийн SDK: nexus, host, catalog, appsdk, migrate), db/migrations/
frontend/       Next.js: app/ (route group-ууд), components/, lib/, tests/
native-apps/    macOS, iOS, Windows, Android клиентүүд ба хуваалцсан гэрээ
catalog/        цөмийн каталог, manifest, chronicle
deploy/         Dockerfile
docs/           баримт (монгол); docs/plans/ — бүтцийн шилжилтийн төлөвлөгөө
scripts/        CI-ийн шалгалтууд
```

## Ажиллуулах

### Урьдчилсан шаардлага

- Docker Compose, эсвэл
- Go 1.26+, Node.js 20+, PostgreSQL 16+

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
өгөөгүй бол demo account үүсэхгүй. `docker-compose.yml` (local хөгжүүлэлт) үүнийг
өөрөө асаадаг.

### Гараар

Эхлээд PostgreSQL (шаардвал Redis)-ийг асаагаад:

```bash
cd backend
go mod download
DATABASE_URL="postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable" \
  go run ./cmd/migrate up

PUBLIC_ORIGIN=http://nexus.localhost:3000 \
ALLOWED_ORIGINS=http://nexus.localhost:3000,http://admin.nexus.localhost:3000 \
CONTROL_PLANE_HOST=admin.nexus.localhost \
  go run ./cmd/api
```

Өөр terminal-д:

```bash
cd frontend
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

cd ../frontend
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

## Баримт

[docs/README.md](docs/README.md) — бүх баримтын индекс. Аюулгүй байдал: [SECURITY.md](SECURITY.md).
