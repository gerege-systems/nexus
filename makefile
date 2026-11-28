.PHONY: dev-backend dev-grafana dev-packages dev-packages-down dev-frontend up down migrate seed test build build-mac run-mac

DATABASE_URL ?= postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable
DEV_TENANT_HOST ?= nexus.localhost
DEV_TENANT_ORIGIN ?= http://$(DEV_TENANT_HOST):3000
DEV_CONTROL_PLANE_HOST ?= admin.nexus.localhost
DEV_REPORTS_HOST ?= reports.nexus.localhost
DEV_BACKUPS_HOST ?= backups.nexus.localhost
DEV_DOCS_HOST ?= docs.nexus.localhost
# The e-ID mock rail, as docker-compose.yml runs it: sign in as AA90010111 with no
# relying-party secret. EID_MOCK_MODE=false make dev-backend talks to the CA.
EID_MOCK_MODE ?= true
CONTACT_MOCK_MODE ?= true
# The global App Store, as a deployment reads it: its signed catalogue, checked
# with the key it publishes (/.well-known/appstore-keys.json). Apps are added to
# this deployment's local store from it in the console (App Store › Глобал).
APP_CATALOG_URL ?= https://appstore.gerege.mn/api/v1/registry
APPSTORE_PUBLIC_KEY ?= QvfYXX+U1f6eiTzqJSBF4CF2jGMRPKgO47Rcv0v68Ls=
# The users' Grafana (deploy/grafana), local: `make dev-grafana`, then
# MONITOR_GRAFANA_URL=http://localhost:3300 make dev-backend. Empty: no live monitoring.
MONITOR_GRAFANA_URL ?=
MONITOR_GRAFANA_PORT ?= 3300
MONITOR_OAUTH_SECRET ?= local-development-monitor-secret-only
MONITOR_GRAFANA_ADMIN_PASSWORD ?= local-development-monitor-admin-only

# ENVIRONMENT is named on every target that runs the backend: unset is read as
# production (config.IsProduction), which refuses plain HTTP and the mocks.
dev-backend:
	cd backend && ENVIRONMENT=development EID_MOCK_MODE="$(EID_MOCK_MODE)" CONTACT_MOCK_MODE="$(CONTACT_MOCK_MODE)" APP_CATALOG_URL="$(APP_CATALOG_URL)" APPSTORE_PUBLIC_KEY="$(APPSTORE_PUBLIC_KEY)" PUBLIC_ORIGIN="$(DEV_TENANT_ORIGIN)" \
		ALLOWED_ORIGINS="$(DEV_TENANT_ORIGIN),http://$(DEV_CONTROL_PLANE_HOST):3000,http://$(DEV_REPORTS_HOST):3000,http://$(DEV_BACKUPS_HOST):3000" \
		MONITOR_GRAFANA_URL="$(MONITOR_GRAFANA_URL)" MONITOR_OAUTH_SECRET="$(MONITOR_OAUTH_SECRET)" MONITOR_GRAFANA_ADMIN_PASSWORD="$(MONITOR_GRAFANA_ADMIN_PASSWORD)" \
		CONTROL_PLANE_HOST="$(DEV_CONTROL_PLANE_HOST)" go run ./cmd/api

# The users' Grafana beside the local API: built from this checkout each time, so a dashboard changed
# here (node deploy/grafana/boards.mjs) is seen at once. People sign in to it with the local platform.
dev-grafana:
	docker build -q -t nexus-grafana:local deploy/grafana
	-docker rm -f nexus-dev-grafana
	docker run -d --name nexus-dev-grafana -p 127.0.0.1:$(MONITOR_GRAFANA_PORT):3000 --add-host host.docker.internal:host-gateway \
		-e MONITOR_GRAFANA_URL=http://localhost:$(MONITOR_GRAFANA_PORT) -e MONITOR_APP_URL="$(DEV_TENANT_ORIGIN)" -e MONITOR_BRAND="Gerege Nexus" \
		-e MONITOR_COOKIE_SECURE=false -e MONITOR_GRAFANA_ADMIN_PASSWORD="$(MONITOR_GRAFANA_ADMIN_PASSWORD)" \
		-e MONITOR_OAUTH_CLIENT_ID=nexus-monitor -e MONITOR_OAUTH_SECRET="$(MONITOR_OAUTH_SECRET)" \
		-e MONITOR_IDP_URL=http://$(DEV_TENANT_HOST):8080 -e MONITOR_IDP_INTERNAL_URL=http://host.docker.internal:8080 \
		-e MONITOR_API_URL=http://host.docker.internal:8080/api/v1/monitoring/grafana nexus-grafana:local

# dev-backend with package apps: the API and the package-runner in Docker (scripts/dev-packages.sh).
dev-packages:
	./scripts/dev-packages.sh

dev-packages-down:
	./scripts/dev-packages.sh down

dev-frontend:
	cd frontends/classic && CONTROL_PLANE_HOST="$(DEV_CONTROL_PLANE_HOST)" REPORTS_HOST="$(DEV_REPORTS_HOST)" BACKUPS_HOST="$(DEV_BACKUPS_HOST)" DOCS_HOST="$(DEV_DOCS_HOST)" \
		NEXT_PUBLIC_API_URL=http://$(DEV_TENANT_HOST):8080/api/v1 \
		NEXT_PUBLIC_CONTROL_PLANE_API_URL=http://$(DEV_CONTROL_PLANE_HOST):8080/api/platform/v1 \
		npm run dev

up:
	docker-compose up -d

down:
	docker-compose down -v

migrate:
	cd backend && DATABASE_URL="$(DATABASE_URL)" go run ./cmd/migrate up

# The demo account is created by the API as it starts, and only when asked
# (config.SeedingEnabled): without SEED_DEMO_DATA this target seeded nothing.
seed:
	cd backend && ENVIRONMENT=development SEED_DEMO_DATA=true DATABASE_URL="$(DATABASE_URL)" go run ./cmd/api

test:
	cd backend && ENVIRONMENT=test go test ./...

build:
	cd backend && go build ./...
	cd frontends/classic && npm run build
	cd native-apps/desktop/macos && ./build.sh

build-mac:
	cd native-apps/desktop/macos && ./build.sh

run-mac: build-mac
	open ~/Library/Developer/Xcode/DerivedData/NexusDesktop-*/Build/Products/Debug/Nexus\ Work.app
