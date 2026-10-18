#!/usr/bin/env bash
set -euo pipefail

BASE="${BASE:-http://localhost:4101}"
BASE="${BASE%/}"
UA="Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
PASS=0
FAIL=0

fetch() {
  local path="$1"
  RESPONSE="$(curl -sS --compressed --max-time 15 --connect-timeout 5 -A "$UA" -w $'\n__HTTP__%{http_code}' "$BASE$path")"
  CODE="${RESPONSE##*$'\n'__HTTP__}"
  HTML="${RESPONSE%$'\n'__HTTP__*}"
}

assert_contains() {
  local content="$1" needle="$2" label="$3"
  if [[ "$content" == *"$needle"* ]]; then
    echo "  [PASS] $label"; PASS=$((PASS + 1))
  else
    echo "  [FAIL] $label"; FAIL=$((FAIL + 1))
  fi
}

check_public() {
  local path="$1" needle="$2" title="$3"
  fetch "$path"
  echo "Checking $path"
  [ "$CODE" = "200" ] && { echo "  [PASS] 200 response"; PASS=$((PASS + 1)); } || { echo "  [FAIL] expected 200, got $CODE"; FAIL=$((FAIL + 1)); }
  assert_contains "$HTML" "$needle" "server-rendered body content"
  assert_contains "$HTML" "<title>$title</title>" "single route title"
  assert_contains "$HTML" "property=\"og:title\" content=\"$title\"" "route-specific Open Graph title"
  assert_contains "$HTML" "rel=\"canonical\" href=\"https://glowlabsplus.com$path\"" "canonical URL"
  if [[ "$HTML" == *'<div id="root"></div>'* ]]; then
    echo "  [FAIL] non-empty server root"; FAIL=$((FAIL + 1))
  else
    echo "  [PASS] non-empty server root"; PASS=$((PASS + 1))
  fi
}

check_noindex() {
  local path="$1"
  fetch "$path"
  echo "Checking gated route $path"
  [ "$CODE" = "200" ] && { echo "  [PASS] 200 response"; PASS=$((PASS + 1)); } || { echo "  [FAIL] expected 200, got $CODE"; FAIL=$((FAIL + 1)); }
  assert_contains "$HTML" 'name="robots" content="noindex, follow"' "noindex directive"
}

check_404() {
  local path="$1"
  fetch "$path"
  echo "Checking unknown route $path"
  [ "$CODE" = "404" ] && { echo "  [PASS] 404 response"; PASS=$((PASS + 1)); } || { echo "  [FAIL] expected 404, got $CODE"; FAIL=$((FAIL + 1)); }
  assert_contains "$HTML" 'name="robots" content="noindex, follow"' "noindex directive"
}

check_redirect() {
  local path="$1" target="$2"
  local result code location
  result="$(curl -sS -o /dev/null --max-time 15 --connect-timeout 5 -w '%{http_code} %{redirect_url}' "$BASE$path")"
  code="${result%% *}"
  location="${result#* }"
  if [ "$code" = "301" ] && [ "$location" = "$BASE$target" ]; then
    echo "  [PASS] $path -> $target"; PASS=$((PASS + 1))
  else
    echo "  [FAIL] $path expected 301 -> $target; got $code $location"; FAIL=$((FAIL + 1))
  fi
}

echo "== SSR verification against $BASE =="
check_public "/" "6 SENTINELS ONLINE" "Glow | Multi-Perspective AI for Deliberate Thinking"
check_public "/pricing" "How billing works" "Pricing &amp; Plans | Glow"
check_public "/about" "What we are building" "About Glow | Multi-Perspective AI"
check_public "/blog" "From the journal" "The Glow Journal | Deliberate AI Thinking"
check_public "/careers" "Our hiring status" "Careers | Glow"
check_public "/security" "Security &amp; Privacy" "Security &amp; Privacy | Glow"
check_public "/terms" "Agreement to these terms" "Terms of Service | Glow"
check_noindex "/chat"
check_404 "/not-a-real-glow-route"
check_redirect "/index.html" "/"
check_redirect "/pricing/" "/pricing"

echo "== Result: PASS=$PASS FAIL=$FAIL =="
[ "$FAIL" = "0" ]
