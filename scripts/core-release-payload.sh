#!/usr/bin/env bash
# The App Store record of one core release (POST /api/v1/ci/core/releases on
# the registry, appstore-gerege-nexus modules/registry/core.go), printed as JSON
# for the backend/vX.Y.Z tag given. Run by .github/workflows/release.yml.
#
#   scripts/core-release-payload.sh backend/v1.53.0
#
# What each field comes from:
#   commit, released_at  the tag's commit and its commit date
#   kind                 the CHANGELOG section's headings: a «⚠️»/Breaking one
#                        makes it breaking, then Security, then Added/Changed
#                        (feature), then Fixed (fix), else docs
#   summary.mn           the section's first heading, after «— », before « (»
#   summary.en           the release commit's subject after «— » (the merge's
#                        second parent, «release: X.Y.Z — …»)
#   web_image            the shell image CI built from the same commit
set -euo pipefail

tag="${1:?usage: core-release-payload.sh backend/vX.Y.Z}"
version="${tag#backend/v}"
commit="$(git rev-list -n 1 "$tag")"
released_at="$(git log -1 --format=%cI "$commit")"

section="$(awk -v v="$version" '
  $0 ~ "^## \\[" v "\\]" {found=1; next}
  found && /^## \[/ {exit}
  found {print}
' CHANGELOG.md)"
headings="$(printf '%s\n' "$section" | grep '^### ' || true)"

kind=docs
if printf '%s' "$headings" | grep -qiE '⚠️|breaking'; then kind=breaking
elif printf '%s' "$headings" | grep -qiE '^### (Security)'; then kind=security
elif printf '%s' "$headings" | grep -qiE '^### (Added|Changed)'; then kind=feature
elif printf '%s' "$headings" | grep -qiE '^### (Fixed|Removed)'; then kind=fix
fi

mn="$(printf '%s\n' "$headings" | head -n1 | sed -E 's/^### [^—]*— *//; s/ *\([0-9-]+\) *$//')"
en="Gerege Nexus ${version}"
subject="$(git log -1 --format=%s "${commit}^2" 2>/dev/null || true)"
if [[ "$subject" == release:*"— "* ]]; then
  en="${subject#*— }"
fi
if [ -z "$mn" ]; then
  mn="Gerege Nexus ${version}"
fi

jq -n \
  --arg version "$version" --arg tag "$tag" --arg commit "$commit" \
  --arg released_at "$released_at" --arg kind "$kind" \
  --arg mn "$mn" --arg en "$en" \
  --arg web_image "ghcr.io/gerege-systems/nexus-gerege-private/frontend:${commit}" \
  '{version: $version, tag: $tag, commit: $commit, released_at: $released_at, kind: $kind,
    summary: {mn: $mn, en: $en}, web_image: $web_image}'
