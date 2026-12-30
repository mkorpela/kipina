#!/bin/sh
# Is web/js/wasm.js built from the engine as it is now?   sh tools/fresh.sh
# With "print", only prints the mark that tools/build.sh writes into the file.
cd "$(dirname "$0")/.."
sum() { if command -v sha256sum > /dev/null; then sha256sum; else shasum -a 256; fi | cut -c1-16; }
now=$(for f in body clock foes friends game garden lamps parcels screens search skills sparks web window world; do tr -d '\r' < "engine/$f.blood"; done | sum)
[ "$1" = print ] && { echo "$now"; exit 0; }
if grep -q "engine $now" web/js/wasm.js; then echo "wasm.js matches the engine"; else echo "wasm.js is OLD: run tools/build.sh and bring web/js/wasm.js back"; exit 1; fi
