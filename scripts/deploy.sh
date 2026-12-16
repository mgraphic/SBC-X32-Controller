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
if [[ ! -f .secrets/auth-secret ]]; then
 docker compose build secret-generator
 secret_tmp=$(mktemp .secrets/auth-secret.temp)
 trap 'rm -f "$secret_tmp"' EXIT
 docker compose run --rm --no-deps --no-TTY secret-generator > "$secret_tmp"
 if [[ ! $(<"$secret_tmp") =~ ^[[:xdigit:]]{64}$ ]]; then
  echo 'Authentication secret generation produced invalid output.' >&2
  exit 1
 fi
 mv "$secret_tmp" .secrets/auth-secret
 trap - EXIT
fi
revision=$(git rev-parse --verify HEAD)
deployed_revision=
if [[ -f .secrets/deployed-revision ]]; then
 deployed_revision=$(<.secrets/deployed-revision)
fi
if [[ "$revision" != "$deployed_revision" ]] && [[ -f data/admin.token || -n "$deployed_revision" ]]; then
 docker compose stop backend
 rm -f data/admin.token
 docker compose up -d --build --wait backend
fi
docker compose up -d --build "$@"
printf '%s\n' "$revision" > .secrets/deployed-revision
echo 'Open http://SERVER-IP:8080'
