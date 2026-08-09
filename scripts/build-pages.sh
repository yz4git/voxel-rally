#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
project_root="$(cd -- "${script_dir}/.." && pwd)"
cd "${project_root}"

vinext_bin="${project_root}/node_modules/.bin/vinext"
if [[ ! -x "${vinext_bin}" ]]; then
  echo "vinext is not installed; run npm ci first." >&2
  exit 1
fi

VOXEL_RALLY_PAGES=1 "${vinext_bin}" build

if [[ ! -f out/index.html ]]; then
  echo "GitHub Pages build did not produce out/index.html." >&2
  exit 1
fi

touch out/.nojekyll
echo "GitHub Pages artifact ready: ${project_root}/out"
