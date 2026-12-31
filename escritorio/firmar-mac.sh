#!/bin/bash
# Firma local, sin cuenta de Apple, y .zip. Sin ella, un Mac con chip de Apple dice que la app está dañada.
# En Mac usa codesign. En Linux, rcodesign (cargo install apple-codesign).
set -euo pipefail
cd "$(dirname "$0")/salida"
version=$(node -p 'require("../package.json").version')
for carpeta in mac-arm64 mac; do
  [ -d "$carpeta" ] || continue
  app=$(find "$carpeta" -maxdepth 1 -name '*.app' | head -1)
  if command -v codesign >/dev/null; then codesign --force --deep --sign - "$app"; codesign --verify --deep --strict "$app"; else rcodesign sign "$app" 2>&1 | tail -1; fi
  zip="Compas-$version-mac-$([ "$carpeta" = mac ] && echo intel || echo apple).zip"
  rm -f "$zip"; (cd "$carpeta" && zip -qry -6 "../$zip" "$(basename "$app")"); ls -lh "$zip"
done
