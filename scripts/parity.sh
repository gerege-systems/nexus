#!/usr/bin/env bash
# Proves this repository serves what nexus-gerege-private served at the commit
# it was copied from: the same frontend addresses, the same API routes and
# middleware chains, the same SDK surface, the same migrations.
#
#   scripts/parity.sh <path-to-old-checkout> <old-sha>
#
# Exits non-zero on the first difference. Used while the new repository is
# built (docs/plans/2026-10-29-nexus-plan-1-foundation.md); delete it once the
# old repository is archived.
set -euo pipefail

old_repo=${1:?usage: scripts/parity.sh <path-to-old-checkout> <old-sha>}
old_sha=${2:?usage: scripts/parity.sh <path-to-old-checkout> <old-sha>}
new_repo=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

git -C "$old_repo" archive "$old_sha" | tar -x -C "$tmp"

# Page and route files under app/, as URLs: route groups "(x)" do not appear.
frontend_urls() {
  (cd "$1/frontend/app" && find . -type f \( -name 'page.tsx' -o -name 'page.ts' -o -name 'route.tsx' -o -name 'route.ts' \)) |
    sed -E 's#^\.##; s#/(page|route)\.tsx?$##; s#/\([^/)]*\)##g; s#^$#/#' | sort -u
}

# The old Go module path, written as the new one, so only real changes show.
normalise() { sed 's#github.com/gerege-systems/nexus-gerege-private#github.com/gerege-systems/nexus#g' "$1"; }

failed=0
compare() {
  local name=$1 old=$2 new=$3
  if diff -u "$old" "$new" > "$tmp/diff"; then
    echo "identical: $name"
  else
    echo "DIFFERENT: $name"
    cat "$tmp/diff"
    failed=1
  fi
}

frontend_urls "$tmp" > "$tmp/urls.old"
frontend_urls "$new_repo" > "$tmp/urls.new"
compare "frontend URLs" "$tmp/urls.old" "$tmp/urls.new"

for golden in backend/pkg/host/testdata/routes.txt \
  backend/internal/workspace/testdata/route_chains.txt \
  backend/pkg/nexus/testdata/api.txt; do
  normalise "$tmp/$golden" > "$tmp/golden.old"
  compare "$golden" "$tmp/golden.old" "$new_repo/$golden"
done

(cd "$tmp/backend/db/migrations" && ls -- *.sql) > "$tmp/migrations.old"
(cd "$new_repo/backend/db/migrations" && ls -- *.sql) > "$tmp/migrations.new"
compare "migrations" "$tmp/migrations.old" "$tmp/migrations.new"

exit $failed
