#!/usr/bin/env bash
set -euo pipefail

repo_root=$(git rev-parse --show-toplevel)
cd "$repo_root"

if [ -n "$(git status --porcelain --untracked-files=all)" ]; then
  echo "START-SYNC BLOCKED: working tree is dirty; preserve and classify local work first." >&2
  exit 2
fi

origin_url=$(git remote get-url origin 2>/dev/null || true)
if [ -z "$origin_url" ]; then
  echo "START-SYNC BLOCKED: origin is missing." >&2
  exit 2
fi

fetch_ts=$(date -u +%Y-%m-%dT%H:%M:%SZ)
git fetch --prune origin
default_branch=$(git remote show origin | sed -n 's/.*HEAD branch: //p')
if [ -z "$default_branch" ]; then
  echo "START-SYNC BLOCKED: unable to determine origin default branch after fetch." >&2
  exit 3
fi

base_ref="origin/$default_branch"
base_sha=$(git rev-parse "$base_ref")
current_branch=$(git symbolic-ref --short HEAD 2>/dev/null || true)

if [ "$current_branch" = "$default_branch" ]; then
  git pull --ff-only origin "$default_branch"
elif ! git merge-base --is-ancestor "$base_ref" HEAD; then
  git merge --no-edit "$base_ref"
fi

head_sha=$(git rev-parse HEAD)
if ! git merge-base --is-ancestor "$base_ref" HEAD; then
  echo "START-SYNC BLOCKED: HEAD is not based on $base_ref after safe synchronization." >&2
  exit 4
fi

printf 'start-sync fetch=%s default=%s origin_default=%s head=%s ancestry=PASS\n' \
  "$fetch_ts" "$default_branch" "$base_sha" "$head_sha"
