#!/bin/sh
# Promote the Dev build to the public Beta (apps.dijaedadula.com/games/barista-city/).
# Usage: sh promote.sh <path to a clone of metalearnhub/barista-city> <new version number>
# Example: sh promote.sh ../barista-city 44   then review, commit and push the beta repo.
set -e
BETA="$1"; N="$2"
[ -n "$BETA" ] && [ -n "$N" ] || { echo "usage: sh promote.sh <beta clone> <version>"; exit 1; }
DEV="$(cd "$(dirname "$0")" && pwd)"; G="$BETA/games/barista-city"
[ -f "$G/index.html" ] || { echo "no games/barista-city in $BETA"; exit 1; }
sh "$DEV/src/build.sh" "$DEV/game.js"
cp "$DEV/style.css" "$DEV/data.js" "$DEV/audio.js" "$DEV/game.js" "$DEV/CREDITS.md" "$G/"
cp -r "$DEV/icons/." "$G/icons/"; cp -r "$DEV/audio/." "$G/audio/"
# index.html: drop the dev-only line, Beta title, new version
grep -v 'DEV-ONLY' "$DEV/index.html" | sed -e 's#<title>Barista City Dev</title>#<title>Barista City</title>#' -e "s/?v=[0-9]*/?v=$N/g" > "$G/index.html"
# sw.js: same file list, Beta cache name
sed -e "s/^const PREFIX = 'bc-dev-';/const PREFIX = 'bc-game-';/" -e "s/^const VERSION = PREFIX + 'v[0-9]*';/const VERSION = PREFIX + 'v$N';/" "$DEV/sw.js" > "$G/sw.js"
echo "{\"v\":$N}" > "$G/version.json"
# Beta keeps its own manifest.json (name "Barista City"), get/ page and backend settings.
grep -q DEV-ONLY "$G/index.html" && { echo "dev line still in beta index"; exit 1; }
echo "Promoted to $G as v$N. Check it, then commit and push the beta repo."
