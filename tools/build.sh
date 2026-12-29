#!/bin/sh
# Compile the engine to WebAssembly and store it in web/js/wasm.js.
# Needs Blood 0.0.26, and Clang and wasm-ld that can target wasm32. Clang 23.1.6 is known to break
# loops at -O2 and -O3, so this asks for a small build instead, which leaves them alone.
set -e
cd "$(dirname "$0")/.."
mkdir -p out
blood build kipina.root -o out/kipina.wasm --emit cdylib --target wasm32-unknown-unknown --opt z
{
  echo "// Written by tools/build.sh from engine/*.blood. Checked by tools/fresh.sh: engine $(sh tools/fresh.sh print)"
  echo "'use strict';"
  printf "K.WASM = '%s';\n" "$(base64 < out/kipina.wasm | tr -d '\r\n')"
} > web/js/wasm.js
ls -l out/kipina.wasm web/js/wasm.js
