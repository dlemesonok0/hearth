#!/usr/bin/env bash
set -euo pipefail

if [[ ! ${SSH_ORIGINAL_COMMAND:-} =~ ^deploy\ ([0-9a-f]{40})$ ]]; then
  echo 'Expected deploy followed by a Git commit SHA' >&2
  exit 2
fi
export HEARTH_IMAGE="hearth:${BASH_REMATCH[1]}"

cd /opt/hearth
exec 9>deploy.lock
flock -w 120 9

docker load --quiet
docker image inspect "$HEARTH_IMAGE" >/dev/null
compose=(docker compose --project-name hearth --file compose.yaml)
previous=$("${compose[@]}" ps --all --quiet hearth)
if [[ -n $previous ]]; then
  previous=$(docker inspect --format '{{.Config.Image}}' "$previous")
fi

if ! "${compose[@]}" up --detach --wait --wait-timeout 60 --pull never; then
  if [[ -n $previous && $previous != "$HEARTH_IMAGE" ]]; then
    HEARTH_IMAGE="$previous" "${compose[@]}" up --detach --wait --wait-timeout 60 --pull never
  elif [[ -z $previous ]]; then
    "${compose[@]}" down
  fi
  exit 1
fi

while IFS= read -r image; do
  if [[ $image =~ ^hearth:[0-9a-f]{40}$ && $image != "$HEARTH_IMAGE" && $image != "$previous" ]]; then
    docker image rm "$image" || true
  fi
done < <(docker image ls hearth --format '{{.Repository}}:{{.Tag}}')
