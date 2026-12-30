#!/bin/sh
# Builds game.js from the parts in src/. Usage: sh src/build.sh   (writes ./game.js in the repo root)
cd "$(dirname "$0")"
OUT="${1:-../game.js}"
<<<<<<< HEAD
{ cat head.js features.js reuse.js workflow.js progress.js people.js premium.js gearart.js geo.js logic.js journey.js farms.js calibrate.js camps.js cup.js nav.js; sed '$ d' sheets.js; cat pause.js art.js about.js brag.js save_io.js telemetry.js push.js; echo '}'; } > "$OUT"
=======
{ cat head.js features.js reuse.js workflow.js progress.js people.js premium.js gearart.js geo.js logic.js journey.js farms.js calibrate.js camps.js cup.js stars.js nav.js; sed '$ d' sheets.js; cat pause.js art.js about.js brag.js save_io.js telemetry.js push.js inbox.js; echo '}'; } > "$OUT"
>>>>>>> 367ee0d (In-app inbox (build 98): pop-up notes and messages from the CRM, Messages under Me with an unread badge; never over a running shift)
node -e "new Function(require('fs').readFileSync(process.argv[1],'utf8'))" "$OUT" && echo built "$OUT"
