#!/usr/bin/env bash
# Waits until the backend that is live on Render includes every backend change of $GITHUB_SHA.
#
# The backend is deployed from `main` and the frontend from `live`, so their commits differ
# even when the backend code is the same. Comparing commit ids would never match; instead:
# the live commit has the same backend/ folder, or $GITHUB_SHA changed nothing in backend/ since
# their common ancestor (the live backend is then the same or newer).
#
# Needs: BACKEND_URL, GITHUB_SHA, a checkout with full history, curl, jq.
set -euo pipefail

timeout_seconds="${WAIT_TIMEOUT_SECONDS:-1800}"
interval_seconds="${WAIT_INTERVAL_SECONDS:-15}"

if [ -z "${BACKEND_URL:-}" ]; then
  echo "::error::Repository variable RENDER_BACKEND_URL is missing."
  exit 1
fi

is_ready() {
  local live="$1" wanted base
  # A commit pushed after this checkout is not here yet.
  git cat-file -e "$live^{commit}" 2>/dev/null || git fetch --quiet origin "$live" 2>/dev/null || return 1
  wanted="$(git rev-parse "$GITHUB_SHA:backend")" || return 1
  [ "$(git rev-parse "$live:backend")" = "$wanted" ] && return 0
  base="$(git merge-base "$live" "$GITHUB_SHA")" || return 1
  [ "$(git rev-parse "$base:backend")" = "$wanted" ]
}

deadline=$((SECONDS + timeout_seconds))
while [ "$SECONDS" -lt "$deadline" ]; do
  live="$(curl --silent --fail --max-time 60 "${BACKEND_URL%/}/api/health" | jq -r '.data.commit // empty')" || live=""
  # Only a commit id may reach git: the value comes from the network.
  if [[ "$live" =~ ^[0-9a-f]{40}$ ]] && is_ready "$live"; then
    echo "Backend is ready (live commit: $live)"
    exit 0
  fi
  echo "Waiting for the backend (live commit: ${live:-unknown})"
  sleep "$interval_seconds"
done

echo "::error::The live backend does not include this commit's backend changes. Check that they were merged to main and that 'Backend CI/CD' deployed them, then re-run this job."
exit 1
