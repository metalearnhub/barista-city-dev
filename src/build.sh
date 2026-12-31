#!/bin/sh
# Builds game.js from the parts in src/. Usage: sh src/build.sh   (writes ./game.js in the repo root)
cd "$(dirname "$0")"
OUT="${1:-../game.js}"
{ cat head.js features.js reuse.js workflow.js progress.js people.js premium.js gearart.js geo.js logic.js cold.js lounge.js tables.js helpers.js journey.js farms.js calibrate.js camps.js cup.js stars.js replay.js char.js nav.js install.js; sed '$ d' sheets.js; cat pause.js art.js about.js brag.js achieve.js save_io.js move.js telemetry.js push.js inbox.js updates.js; echo '}'; } > "$OUT"
node -e "new Function(require('fs').readFileSync(process.argv[1],'utf8'))" "$OUT" && echo built "$OUT"
