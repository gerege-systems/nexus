.PHONY: dev-backend dev-packages dev-packages-down dev-frontend up down migrate seed test build build-mac run-mac

DATABASE_URL ?= postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable
DEV_TENANT_HOST ?= nexus.localhost
DEV_TENANT_ORIGIN ?= http://$(DEV_TENANT_HOST):3000
DEV_CONTROL_PLANE_HOST ?= admin.nexus.localhost
DEV_MONITOR_HOST ?= monitoring.nexus.localhost
DEV_REPORTS_HOST ?= reports.nexus.localhost
DEV_BACKUPS_HOST ?= backups.nexus.localhost
DEV_DOCS_HOST ?= docs.nexus.localhost
# The eID mock rail, as docker-compose.yml runs it: sign in as AA90010111 with no
# relying-party secret. EID_MOCK_MODE=false make dev-backend talks to the CA.
EID_MOCK_MODE ?= true
# The global App Store, as a deployment reads it: its signed catalogue, checked
# with the key it publishes (/.well-known/appstore-keys.json). Apps are added to
# this deployment's local store from it in the console (App Store › Глобал).
APP_CATALOG_URL ?= https://appstore.gerege.net/api/v1/registry
APPSTORE_PUBLIC_KEY ?= QvfYXX+U1f6eiTzqJSBF4CF2jGMRPKgO47Rcv0v68Ls=

dev-backend:
	cd backend && EID_MOCK_MODE="$(EID_MOCK_MODE)" APP_CATALOG_URL="$(APP_CATALOG_URL)" APPSTORE_PUBLIC_KEY="$(APPSTORE_PUBLIC_KEY)" PUBLIC_ORIGIN="$(DEV_TENANT_ORIGIN)" \
		ALLOWED_ORIGINS="$(DEV_TENANT_ORIGIN),http://$(DEV_CONTROL_PLANE_HOST):3000,http://$(DEV_MONITOR_HOST):3000,http://$(DEV_REPORTS_HOST):3000,http://$(DEV_BACKUPS_HOST):3000" \
		CONTROL_PLANE_HOST="$(DEV_CONTROL_PLANE_HOST)" go run ./cmd/api

# dev-backend with package apps: the API and the package-runner in Docker (scripts/dev-packages.sh).
dev-packages:
	./scripts/dev-packages.sh

dev-packages-down:
	./scripts/dev-packages.sh down

dev-frontend:
	cd frontend && CONTROL_PLANE_HOST="$(DEV_CONTROL_PLANE_HOST)" MONITOR_HOST="$(DEV_MONITOR_HOST)" REPORTS_HOST="$(DEV_REPORTS_HOST)" BACKUPS_HOST="$(DEV_BACKUPS_HOST)" DOCS_HOST="$(DEV_DOCS_HOST)" \
		NEXT_PUBLIC_API_URL=http://$(DEV_TENANT_HOST):8080/api/v1 \
		NEXT_PUBLIC_CONTROL_PLANE_API_URL=http://$(DEV_CONTROL_PLANE_HOST):8080/api/platform/v1 \
		npm run dev

up:
	docker-compose up -d

down:
	docker-compose down -v

migrate:
	cd backend && DATABASE_URL="$(DATABASE_URL)" go run ./cmd/migrate up

seed:
	cd backend && DATABASE_URL="$(DATABASE_URL)" go run ./cmd/api

test:
	cd backend && go test ./...

build:
	cd backend && go build ./...
	cd frontend && npm run build
	cd native-apps/desktop/macos && ./build.sh

build-mac:
	cd native-apps/desktop/macos && ./build.sh

run-mac: build-mac
	open ~/Library/Developer/Xcode/DerivedData/NexusGeregeDesktop-*/Build/Products/Debug/NexusGeregeDesktop.app
