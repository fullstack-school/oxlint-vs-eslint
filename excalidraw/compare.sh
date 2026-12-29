#!/usr/bin/env bash
# Lints Excalidraw at one commit with ESLint, with Oxlint, and with Oxlint after deleting baseUrl.
# Needs about 8 GB of free memory for ESLint. Works in .excalidraw/, which git ignores.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bin="$here/../node_modules/.bin"
work="$here/../.excalidraw"
commit=02fbf77ded170d9405ca7c4b94f30c4652d8278a

step="${1:-all}"
if [[ $step == all || $step == setup ]]; then
  rm -rf "$work" && mkdir -p "$work" && cd "$work"
  git init -q
  git fetch -q --depth 1 https://github.com/excalidraw/excalidraw.git "$commit"
  git checkout -q FETCH_HEAD
  npx -y pnpm@11.28.12 install --frozen-lockfile --ignore-scripts >/dev/null
  ln -s "$bin/tsgolint" node_modules/.bin/tsgolint
  ln -s "$here/../node_modules/typescript-eslint" node_modules/typescript-eslint
  cp "$here/eslint.config.mjs" "$here/oxlintrc.json" .
fi
cd "$work"
dirs=(packages excalidraw-app)
if [[ $step == all || $step == oxlint ]]; then
  "$bin/oxlint" -c oxlintrc.json "${dirs[@]}" -f json >oxlint-as-is.json || true
fi
if [[ $step == all || $step == oxlint-fixed ]]; then
  sed -i.bak '/"baseUrl"/d' tsconfig.json
  "$bin/oxlint" -c oxlintrc.json "${dirs[@]}" -f json >oxlint-fixed.json || true
  mv tsconfig.json.bak tsconfig.json
fi
if [[ $step == all || $step == eslint ]]; then
  NODE_OPTIONS=--max-old-space-size=8192 "$bin/eslint" "${dirs[@]}" -f json >eslint.json 2>eslint.log || true
fi
if [[ $step == all || $step == count ]]; then
  node "$here/count.mjs" eslint.json oxlint-as-is.json oxlint-fixed.json
fi
