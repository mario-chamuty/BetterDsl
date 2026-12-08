#!/usr/bin/env bash
# Packages the extension into dist/ for both browsers.
# Chrome does not know `browser_specific_settings` and warns about it, so the
# Chrome build drops it; Firefox needs it for the add-on ID.
set -euo pipefail
cd "$(dirname "$0")"

version=$(jq -r .version manifest.json)
rm -rf dist
for target in chrome firefox; do
  mkdir -p "dist/$target"
  cp -r src icons "dist/$target/"
done
jq 'del(.browser_specific_settings)' manifest.json > dist/chrome/manifest.json
cp manifest.json dist/firefox/manifest.json

(cd dist/chrome && zip -qr "../betterdsl-$version-chrome.zip" .)
(cd dist/firefox && zip -qr "../betterdsl-$version-firefox.zip" .)
ls -1 dist/*.zip
