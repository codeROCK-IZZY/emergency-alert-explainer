#!/usr/bin/env bash
# Build the AWS Lambda package for the public demo: build/lambda/heedline-lambda.zip
# Heedline has no runtime dependencies, so the package is the source plus the data it reads.
#   PY=python bash scripts/build_lambda.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${PY:-python}
OUT=build/lambda
PKG=$OUT/package
rm -rf "$OUT" && mkdir -p "$PKG/data"
cp -r src "$PKG/src"
cp data/templates.json data/audit.json data/samples.json data/zcta.csv.gz "$PKG/data/"
printf '{ "name": "heedline", "type": "module", "private": true }\n' > "$PKG/package.json"
(cd "$PKG" && "$PY" -c "
import os, zipfile
with zipfile.ZipFile('../heedline-lambda.zip', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for root, _, files in os.walk('.'):
        for f in files:
            p = os.path.join(root, f)
            z.write(p, os.path.relpath(p, '.').replace(os.sep, '/'))
")
echo "zip: $(( $(stat -c %s "$OUT/heedline-lambda.zip") / 1024 )) KB"
