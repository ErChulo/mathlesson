#!/usr/bin/env bash
# Runs the e2e suite in the same container image as the CI "e2e" job (gate G4).
#
#   npm run e2e:docker               # run the suite
#   npm run e2e:update-baselines     # rewrite e2e/__screenshots__ (extra args go to playwright)
#
# Screenshot baselines must come from this image, never from a host browser
# (docs/testing/e2e.md). Keep IMAGE equal to .github/workflows/ci.yml and to the
# exact @playwright/test version in package.json.
set -euo pipefail

IMAGE='mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5'
root="$(cd "$(dirname "$0")/../.." && pwd)"

pinned="$(node -p "require('$root/package.json').devDependencies['@playwright/test']")"
case "$IMAGE" in
  *":v${pinned}-"*) ;;
  *) echo "Image tag does not match @playwright/test ${pinned}: ${IMAGE}" >&2; exit 1 ;;
esac

# node_modules lives in a named volume so the container's install never touches the host's.
exec docker run --rm --ipc=host \
  --user "$(id -u):$(id -g)" -e HOME=/tmp -e CI=1 \
  -v "$root:/work" -v mathlesson-e2e-node-modules:/work/node_modules -w /work \
  "$IMAGE" \
  bash -c 'npm ci && npm run build && npm run e2e:fixtures && npx playwright test "$@"' bash "$@"
