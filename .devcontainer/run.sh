#!/usr/bin/env bash
# Runs a command in the development container, with rootless Podman.
# Without a command it runs `deno task check`.
set -euo pipefail

root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
(($#)) || set -- deno task check

if [[ "$(podman info --format '{{.Host.Security.Rootless}}')" != true ]]; then
  echo "run.sh: needs rootless Podman" >&2
  exit 1
fi

# The tag follows the Dockerfile, so a change to it builds a new image.
hash="$(sha256sum "$root/.devcontainer/Dockerfile")"
image="localhost/gitter-dev:${hash:0:16}"
if ! podman image exists "$image"; then
  podman build --memory=4g --tag "$image" "$root/.devcontainer" >&2
fi

terminal=()
if [[ -t 0 && -t 1 ]]; then terminal=(--tty); fi

# Keep these limits equal to those in devcontainer.json. The `z` lets the
# container read the checkout where SELinux is on.
exec podman run --rm --interactive "${terminal[@]}" \
  --memory=4g --memory-swap=4g --pids-limit=512 --cpus=4 \
  --userns=keep-id:uid=1000,gid=1000 \
  --volume "$root:/workspace:rw,z" \
  --volume gitter-deno-cache:/home/dev/.cache/deno \
  "$image" "$@"
