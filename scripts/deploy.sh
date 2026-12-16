#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."

bold= green= yellow= reset=
if [[ -t 1 && ${TERM:-dumb} != dumb && -z ${NO_COLOR:-} ]]; then
 bold=$'\033[1;36m'
 green=$'\033[1;32m'
 yellow=$'\033[1;33m'
 reset=$'\033[0m'
fi

section() { printf '\n%s%s%s\n' "$bold" "$1" "$reset"; }
success() { printf '%s%s%s\n' "$green" "$1" "$reset"; }
warning() { printf '%s%s%s\n' "$yellow" "$1" "$reset"; }
trap 'printf "\nDeployment stopped. Check the messages above and rerun the script; answer every prompt if input ended.\n" >&2' ERR

section 'SBC X32 Controller deployment'
printf 'This script configures the app, checks authentication, and starts the requested Docker services.\n'

section '[1/5] Checking Docker Compose'
docker compose version
umask 077
mkdir -p .secrets data

section '[2/5] Configuring app names'
if [[ ! -f frontend/branding.local ]]; then
 printf 'Choose the names shown in the app, browser and home screen. Press Enter to keep each default.\n'
 printf 'Mixer header name [SBC Mixer]: '
 read -r app_header
 printf 'Browser page title [SBC X32 Controller]: '
 read -r app_title
 printf 'App name [SBC X32 Controller]: '
 read -r app_name
 printf 'Home-screen name [SBC Audio]: '
 read -r app_short_name
 branding_tmp=$(mktemp frontend/branding.local.XXXXXX)
 trap 'rm -f "$branding_tmp"' EXIT
 printf '%s\n' "$app_header" "$app_title" "$app_name" "$app_short_name" > "$branding_tmp"
 mv "$branding_tmp" frontend/branding.local
 trap - EXIT
 unset app_header app_title app_name app_short_name
 success 'App name choices saved for future deployments.'
else
 printf 'Using the previously saved app name choices.\n'
fi

section '[3/5] Preparing admin authentication'
if [[ ! -f .secrets/admin-password ]]; then
 printf 'Choose a strong admin password of 4 to 256 characters. Typing will be hidden.\n'
 warning 'The default 0000 is insecure; use it only for isolated testing.'
 while true; do
  printf 'Admin password [0000]: '
  read -rs p; printf '\n'
  p=${p:-0000}
  printf 'Confirm password: '
  read -rs c; printf '\n'
  if [[ ${#p} -ge 4 && "$p" == "$c" ]]; then break; fi
  warning 'Passwords must match and have at least four characters. Please try again.'
 done
 printf %s "$p" > .secrets/admin-password
 unset p c
 success 'Admin password saved.'
else
 printf 'Using the existing admin password.\n'
fi
if [[ ! -f .secrets/auth-secret ]]; then
 printf 'Building the secret generator and creating an authentication secret. This may take a few minutes.\n'
 docker compose build secret-generator
 secret_tmp=$(mktemp .secrets/auth-secret.temp)
 trap 'rm -f "$secret_tmp"' EXIT
 docker compose run --rm --no-deps --no-TTY secret-generator > "$secret_tmp"
 if [[ ! $(<"$secret_tmp") =~ ^[[:xdigit:]]{64}$ ]]; then
  printf 'Error: Authentication secret generation produced invalid output.\n' >&2
  exit 1
 fi
 mv "$secret_tmp" .secrets/auth-secret
 trap - EXIT
 success 'Authentication secret created.'
else
 printf 'Using the existing authentication secret.\n'
fi

section '[4/5] Checking for a repository update'
revision=$(git rev-parse --verify HEAD)
deployed_revision=
if [[ -f .secrets/deployed-revision ]]; then
 deployed_revision=$(<.secrets/deployed-revision)
fi
if [[ "$revision" != "$deployed_revision" ]] && [[ -f data/admin.token || -n "$deployed_revision" ]]; then
 printf 'A new or previously unrecorded revision was detected. Stopping the backend and regenerating its admin token.\n'
 docker compose stop backend
 rm -f data/admin.token
 printf 'Building the backend and waiting for it to become healthy...\n'
 docker compose up -d --build --wait backend
 success 'Backend restarted with a new admin token.'
else
 printf 'No existing admin token needs to be regenerated.\n'
fi

section '[5/5] Building and starting services'
printf 'Docker Compose will show its progress below. The first build may take several minutes.\n'
docker compose up -d --build "$@"
printf '%s\n' "$revision" > .secrets/deployed-revision
success 'Docker Compose finished starting the requested services.'
if [[ $# -eq 0 ]]; then
 printf '\nNext steps:\n'
 printf '  1. Open http://localhost:8080 on this computer, or http://SERVER-IP:8080 on another device.\n'
 printf '  2. Open Settings and log in with the admin password to configure your mixer.\n'
 printf '  3. If the app is not ready yet, check its status with: docker compose ps\n'
else
 printf 'Check the requested services with: docker compose ps\n'
fi
