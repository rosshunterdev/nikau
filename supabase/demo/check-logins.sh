#!/usr/bin/env bash
# Checks the demo logins on the LOCAL Supabase after supabase/demo/reset.sql has run:
# each one can sign in, and sees the right clients (coordinator all 6, worker the 3 assigned).
# Usage: bash supabase/demo/check-logins.sh <password the reset was run with>
set -euo pipefail

password="${1:?Usage: check-logins.sh <demo password>}"
eval "$(supabase status -o env)"
key="${PUBLISHABLE_KEY:-$ANON_KEY}"

check() {
  local email="$1" expected="$2" token count
  token=$(curl -sf "$API_URL/auth/v1/token?grant_type=password" \
            -H "apikey: $key" -H "Content-Type: application/json" \
            -d "{\"email\":\"$email\",\"password\":\"$password\"}" \
          | grep -o '"access_token":"[^"]*"' | cut -d'"' -f4) || true
  if [ -z "$token" ]; then
    echo "Could not sign in as $email" >&2
    exit 1
  fi

  count=$(curl -sf "$API_URL/rest/v1/clients?select=client_id" \
            -H "apikey: $key" -H "Authorization: Bearer $token" \
          | grep -o '"client_id"' | wc -l)
  if [ "$count" -ne "$expected" ]; then
    echo "$email sees $count clients, expected $expected" >&2
    exit 1
  fi
  echo "Signed in as $email: sees $count clients"
}

check demo.coordinator@example.com 6
check demo.worker@example.com 3
