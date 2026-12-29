#!/bin/sh
# Every stage of the pilot, side by side. Prints what each one did.
#   sh tools/play/all.sh [seconds at most] [stages]
cd "$(dirname "$0")/../.."
most=${1:-240}
[ $# -gt 0 ] && shift
[ $# -gt 0 ] || set -- story chase ending climb finds finds2 nose finds3 finds4 outside sorting leak bilge shift hall echoes garden lamps lamps2 lamps3 lamps4 lamps5
mkdir -p out/runs
for s in "$@"; do
  perl -e 'alarm shift; exec @ARGV' "$most" node --max-old-space-size=8000 tools/play/pilot.mjs "out/runs/$s.json" "$s" 7 > "out/runs/$s.txt" 2>&1 || echo "$s did not finish" >> "out/runs/$s.txt" &
done
wait
for s in "$@"; do echo "== $s"; tail -${LINES_EACH:-14} "out/runs/$s.txt"; done
