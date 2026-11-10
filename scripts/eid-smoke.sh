#!/usr/bin/env bash
# eid-smoke.sh ORIGIN — does an e-ID sign-in still start?
#
# Starts one QR e-ID session the way a desktop browser does and checks that the
# CA answered with a session and its https device link. Health checks never
# touch e-ID, so a relying-party address the CA stopped serving (the /v3
# prefix, 2026-09-29) left every sign-in at 502 with /health green.
#
# It proves the API reaches the CA with this deployment's credentials and
# mutual-TLS certificate, and that the CA hands back a link a phone can scan.
# No callback: the CA counts a session started with one as a same-device
# (App2App) attempt, and a probe that never approves filled its statistics
# with App2App timeouts. The callback path is exercised by real sign-ins.
#
# The session it starts is never approved and expires on the CA by itself.
# Used by eid-smoke.yml on a schedule.
set -euo pipefail

origin=${1:?usage: eid-smoke.sh https://nexus.example}
origin=${origin%/}

body=$(mktemp)
trap 'rm -f "$body"' EXIT

status=$(curl -sS --max-time 30 --retry 3 --retry-delay 5 --retry-all-errors \
    -o "$body" -w '%{http_code}' \
    -H 'Content-Type: application/json' \
    -X POST "$origin/api/v1/auth/eid/start" \
    --data '{}') || status=000

if [[ "$status" != 200 ]]; then
    echo "eid-smoke: POST /api/v1/auth/eid/start answered $status: $(head -c 300 "$body")" >&2
    exit 1
fi

# The QR payload is, by EID_DEVICE_LINK_MODE, either the legacy
# {deviceLinkBase}?sessionId=<uuid>&vc=<digits> (eidrp.SameDeviceLink) or the
# v3 {deviceLinkBase}?deviceLinkType=QR&elapsedSeconds=N&…&authCode=… link.
if ! python3 - "$body" <<'PY'
import json, re, sys
answer = json.load(open(sys.argv[1]))
link = answer.get("device_link_url", "")
sid = answer.get("session_id", "")
legacy = re.fullmatch(r"https://[^/?#]+/[^?#]*\?sessionId=[0-9a-f-]{36}&vc=[0-9]+(&.*)?", link) and sid in link
v3 = re.fullmatch(r"https://[^/?#]+/[^?#]*\?deviceLinkType=QR&elapsedSeconds=[0-9]+&sessionToken=[A-Za-z0-9_-]+&sessionType=auth&version=1\.0&lang=[a-z]{3}&authCode=[A-Za-z0-9_-]{43}", link)
if not sid or not (legacy or v3):
    print("eid-smoke: no usable device_link_url in the answer: %r" % link, file=sys.stderr)
    sys.exit(1)
PY
then
    exit 1
fi
echo "eid-smoke: $origin starts an e-ID sign-in"
