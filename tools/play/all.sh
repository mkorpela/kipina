#!/bin/sh
# Every stage of the pilot, side by side. Prints what each one did, and fails if one of them did not get through.
#   sh tools/play/all.sh [seconds at most] [stages]
cd "$(dirname "$0")/../.."
most=${1:-240}
[ $# -gt 0 ] && shift
[ $# -gt 0 ] || set -- story chase ending climb finds finds2 nose finds3 finds4 outside sorting leak bilge shift hall echoes garden tuuli courier moth ride corridor statues lamps lamps2 lamps3 lamps4 lamps5 lamps6 lamps7 lamps8 lamps9
mkdir -p out/runs
for s in "$@"; do
  (from=$(date +%s); perl -e 'alarm shift; exec @ARGV' "$most" node --max-old-space-size=8000 tools/play/pilot.mjs "out/runs/$s.json" "$s" 7 > "out/runs/$s.txt" 2>&1 || echo "$s did not finish" >> "out/runs/$s.txt"; echo $(($(date +%s) - from)) > "out/runs/$s.secs") &
done
wait
for s in "$@"; do echo "== $s, $(cat "out/runs/$s.secs") s to work out"; tail -${LINES_EACH:-14} "out/runs/$s.txt"; done
bad=0
for s in "$@"; do grep -q "^ *[0-9:]*  done: $s," "out/runs/$s.txt" || { echo "FAIL $s"; bad=1; }; done
exit $bad
