#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p voice-assets
cd voice-assets

fetch() {
  local name=$1 digest=$2 url=$3
  if echo "$digest  $name" | sha256sum --check --status 2>/dev/null; then return; fi
  curl --fail --location --silent --show-error --retry 3 --max-time 180 "$url" -o "$name.part"
  echo "$digest  $name.part" | sha256sum --check --status
  mv "$name.part" "$name"
}

model=https://huggingface.co/ayousanz/piper-plus-css10-ja-6lang/resolve/bd0d812d4db9182ecdb907ef074becf9e230c17f
fetch japanese.onnx 5ebc51dbf897238523f3df0d6e0f6c93033bc5cda3f8602a8379ebe2a4738c42 "$model/css10-ja-6lang-fp16.onnx"
fetch japanese.onnx.json 3c613dacf139349c20159433559b2e94e6364e9a340d95245f3de6006f453fcc "$model/config.json"
fetch piper.tgz 4f8f63cdadd4391fc37fec33ae3541aa76326d7a368b5da5a9d6fc1b87cbfafc https://registry.npmjs.org/piper-plus/-/piper-plus-0.9.1.tgz
tar -xOf piper.tgz package/dist/rust-wasm/piper_plus_wasm.js > phonemizer.mjs
tar -xOf piper.tgz package/dist/rust-wasm/piper_plus_wasm_bg.wasm > phonemizer.wasm
tar -xOf piper.tgz package/src/short-text.js > short-text.mjs
tar -xOf piper.tgz package/LICENSE.md > LICENSE.md
tar -xOf piper.tgz package/THIRD-PARTY-LICENSES.md > THIRD-PARTY-LICENSES.md
