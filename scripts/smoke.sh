#!/usr/bin/env bash
# Smoke test a running deployment end to end: health, readiness, sign-up, post a job by voice
# text, AI understanding, and the web app's main screen.
#   scripts/smoke.sh https://dev.example.com          (web origin; /api is proxied)
#   API_URL=https://api-dev.example.com scripts/smoke.sh https://dev.example.com
set -euo pipefail
WEB="${1:?usage: smoke.sh <web-url>}"
WEB="${WEB%/}"
API="${API_URL:-$WEB}"
API="${API%/}"
fail() { echo "SMOKE FAIL: $*" >&2; exit 1; }
req() { curl -fsS --retry 5 --retry-delay 5 --retry-all-errors --max-time 20 "$@"; }

echo "→ $API/api/health";  req "$API/api/health" | grep -q '"ok":true' || fail health
echo "→ $API/api/ready";   req "$API/api/ready"  | grep -q '"ok":true' || fail ready
PHONE="9$(date +%s | tail -c 10)"
echo "→ register a throwaway seeker"
TOKEN=$(req -X POST "$API/api/auth/register" -H 'content-type: application/json' \
  -d "{\"phone\":\"$PHONE\",\"pin\":\"482915\",\"name\":\"Smoke Test\",\"role\":\"seeker\"}" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])') || fail register
echo "→ post a job from a transcript"
req -X POST "$API/api/jobs" -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"transcript":"Kal Janakpuri mein plumber chahiye, paanch sau tak"}' | grep -q '"trade":"plumber"' || fail job
echo "→ AI understand"
req -X POST "$API/api/ai/understand" -H 'content-type: application/json' -d '{"text":"electrician chahiye"}' | grep -q '"question"' || fail ai
req -X POST "$API/api/auth/logout" -H "authorization: Bearer $TOKEN" -o /dev/null || fail logout
echo "→ $WEB/ (main screen)"
req "$WEB/" | grep -qi 'Hunar' || fail web
echo "SMOKE OK"
