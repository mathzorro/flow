#!/bin/sh
# Core checks (node) and browser checks (Playwright with system Chrome). Run from anywhere.
cd "$(dirname "$0")/.."
export NODE_PATH="$(npm root -g)"
sh build.sh
echo '== core: oruga'; node tests/core-oruga.test.js | grep -c 'problems=0'
echo '== core: caracol and random custom graphs'; node tests/core-general.test.js | grep -c BAD || true
echo '== core: Pitman-Stanley'; node tests/core-ps.test.js | tail -1
for f in tests/e2e-*.js; do echo "== $f"; timeout 180 node "$f" 2>&1 | tail -1; done
