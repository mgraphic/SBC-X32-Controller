#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose version
umask 077
mkdir -p .secrets data
if [[ ! -f .secrets/admin-password ]]; then
 while true; do
  read -rsp 'Admin password [0000]: ' p; echo
  p=${p:-0000}
  read -rsp 'Confirm password: ' c; echo
  if [[ ${#p} -ge 4 && "$p" == "$c" ]]; then break; fi
  echo 'Passwords must match and have at least four characters.'
 done
 printf %s "$p" > .secrets/admin-password
 unset p c
fi
if [[ ! -f .secrets/auth-secret ]]; then command openssl rand -hex 32 > .secrets/auth-secret; fi
docker compose up -d --build "$@"
echo 'Open http://SERVER-IP:8080'
