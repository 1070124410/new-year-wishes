#!/bin/sh
set -eu
dest=${1:?Please supply an absolute .zip path}
case "$dest" in
  /*.zip) ;;
  *) echo 'An absolute .zip path is required' >&2; exit 1;;
esac
if [ -e "$dest" ]; then echo "File already exists: $dest" >&2; exit 1; fi
cd "$(dirname "$0")/.."
node --test dev/*.test.js
zip -X "$dest" game.js game.json project.config.json config.js core.js wishes.js sky.jpg ma.woff OFL.txt
unzip -t "$dest"
