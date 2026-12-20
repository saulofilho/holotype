#!/bin/sh
# Renders the share image and the README images with headless Chrome.
# Serve the holotype folder on 127.0.0.1:9133 first:
#   python3 -m http.server 9133 --bind 127.0.0.1 --directory holotype
# then, from the holotype folder:  sh tools/shots.sh
# The pack, album and seal shots use a demo album (tools/demo.html) in a
# throwaway browser profile, so your own album is never touched.
set -e
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
URL=http://127.0.0.1:9133
OUT=assets/readme
TMP=$(mktemp -d)
mkdir -p "$OUT"

shot() { # file width height path
  "$CHROME" --headless --hide-scrollbars --disable-gpu --user-data-dir="$TMP/profile" \
    --window-size="$2,$3" --virtual-time-budget=10000 --screenshot="$TMP/shot.png" "$URL/$4" 2>/dev/null
  case "$1" in
    *.png) cp "$TMP/shot.png" "$1" ;;
    *) sips -s format jpeg -s formatOptions 84 "$TMP/shot.png" --out "$1" >/dev/null ;;
  esac
  echo "$1"
}

shot assets/og.png 1200 630 "tools/og.html"
shot "$OUT/ladder.jpg" 1240 640 "tools/ladder.html"
shot "$OUT/card.jpg" 1000 900 "card.html?n=31"
# from here on the throwaway profile holds the demo album
shot "$OUT/album.jpg" 1240 1240 "tools/demo.html?go=album.html"
shot "$OUT/pack.jpg" 1240 900 "index.html"
rm -rf "$TMP"
