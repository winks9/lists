#!/bin/bash
# Runs every test, four at a time (more overloads the Mac and upsets the timing). Screenshots go to tests/out.
cd "$(dirname "$0")" || exit 1
ENV=${TOTE_TESTS:-$PWD}
export PLAYWRIGHT_BROWSERS_PATH=$ENV/browsers PYTHONDONTWRITEBYTECODE=1
[ -x "$ENV/venv/bin/python" ] || { echo "First: python3 -m venv tests/venv && tests/venv/bin/pip install playwright pillow && PLAYWRIGHT_BROWSERS_PATH=tests/browsers tests/venv/bin/playwright install webkit"; exit 1; }
mkdir -p out; rm -f out/*.txt
printf '%s\n' looks core homepage lists install keyboard adding launch fixes | xargs -P 4 -I{} sh -c '"$0" {}.py > out/{}.txt 2>&1' "$ENV/venv/bin/python"
good=$(grep -l '^FAILS 0' out/*.txt | wc -l | tr -d ' ')
grep -v '^PASS\|^FAILS 0' out/*.txt | cut -c1-400
echo "$good of 9 sets passed, $(cat out/*.txt | grep -c '^PASS') checks"
[ "$good" = 9 ]
