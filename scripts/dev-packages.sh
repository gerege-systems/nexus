#!/usr/bin/env bash
# dev-packages.sh [down] — `make dev-backend` with package apps (docs/PACKAGES.md).
#
# A package runs in its own container, and the API reaches it by the container's
# name. Docker Desktop does not route those names to the Mac, so the API started
# by `make dev-backend` cannot open an installed package. This runs the API and
# the package-runner in Docker instead, on one network with the packages, the
# API published on :8080 as before; the database stays the local one.
#
# The binaries are this checkout's, built for Linux each run. A private image
# needs ghcr credentials in PACKAGE_REGISTRY_USER/PACKAGE_REGISTRY_TOKEN, or
# `docker pull` it once: the runner does not pull a digest Docker already holds.
#
# Stop `make dev-backend` first (it holds :8080). `down` stops both containers.
set -euo pipefail

net=nexus-dev-packages
image=nexus-dev-packages
if [[ ${1:-} == down ]]; then
  docker rm -f nexus-dev-api nexus-dev-package-runner >/dev/null 2>&1 || true
  exit 0
fi

repo=$(cd "$(dirname "$0")/.." && pwd)
ctx=$(mktemp -d)
trap 'rm -rf "$ctx"' EXIT
arch=$(go -C "$repo/backend" env GOARCH)
for cmd in api package-runner; do
  (cd "$repo/backend" && GOOS=linux GOARCH=$arch CGO_ENABLED=0 go build -o "$ctx/$cmd" "./cmd/$cmd")
done
cp -R "$repo/catalog" "$ctx/catalog"
cp -R "$repo/backend/db/migrations" "$ctx/migrations"
cat >"$ctx/Dockerfile" <<'EOF'
FROM alpine:3.24
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app
COPY api package-runner /app/
COPY catalog /app/catalog
COPY migrations /app/db/migrations
EOF
docker build -q -t $image "$ctx" >/dev/null

docker network inspect $net >/dev/null 2>&1 || docker network create $net >/dev/null
docker rm -f nexus-dev-api nexus-dev-package-runner >/dev/null 2>&1 || true
db="postgres://postgres:postgrespassword@host.docker.internal:5432/platform_db?sslmode=disable"
origin=${DEV_TENANT_ORIGIN:-http://nexus.localhost:3000}

docker run -d --name nexus-dev-api --network $net -p 8080:8080 \
  -e DATABASE_URL="$db" -e PACKAGES_ENABLED=true \
  -e EID_MOCK_MODE="${EID_MOCK_MODE:-true}" -e DEMO_REQUESTS="${DEMO_REQUESTS:-true}" \
  -e APP_CATALOG_URL="${APP_CATALOG_URL:-https://appstore.gerege.net/api/v1/registry}" \
  -e APPSTORE_PUBLIC_KEY="${APPSTORE_PUBLIC_KEY:-QvfYXX+U1f6eiTzqJSBF4CF2jGMRPKgO47Rcv0v68Ls=}" \
  -e PUBLIC_ORIGIN="$origin" -e EID_APP_CALLBACKS="${EID_APP_CALLBACKS:-}" \
  -e EID_ACCOUNT_KEY="${EID_ACCOUNT_KEY:-local-development-eid-account-key-only}" \
  -e INTEGRATION_ENCRYPTION_KEY="${INTEGRATION_ENCRYPTION_KEY:-local-development-integration-key-only}" \
  -e ALLOWED_ORIGINS="$origin,http://admin.nexus.localhost:3000,http://monitoring.nexus.localhost:3000,http://reports.nexus.localhost:3000,http://backups.nexus.localhost:3000" \
  -e CONTROL_PLANE_HOST=admin.nexus.localhost \
  -e GOOGLE_OAUTH_CLIENT_ID -e GOOGLE_OAUTH_CLIENT_SECRET -e INTEGRATION_OAUTH_ORIGIN=http://localhost:8080 \
  $image /app/api >/dev/null

docker run -d --name nexus-dev-package-runner --network $net \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -e DATABASE_URL="$db" -e PACKAGE_NETWORK=$net \
  -e PACKAGE_ISSUER="$origin" \
  -e PACKAGE_JWKS_URL=http://nexus-dev-api:8080/.well-known/jwks.json \
  -e PACKAGE_SECRET=local-development-package-secret-only \
  -e PACKAGE_DB_HOST=host.docker.internal:5432 -e PACKAGE_RECONCILE_INTERVAL=5s \
  -e PACKAGE_REGISTRY_USER="${PACKAGE_REGISTRY_USER:-}" -e PACKAGE_REGISTRY_TOKEN="${PACKAGE_REGISTRY_TOKEN:-}" \
  $image /app/package-runner >/dev/null

echo "API on :8080 with packages; logs: docker logs -f nexus-dev-api | nexus-dev-package-runner"
