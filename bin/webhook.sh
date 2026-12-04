#!/bin/bash
# Called by server.ts on POST /webhook, from the repo root.
#
# The site is built into .dist-next and only replaces dist/ once the whole build has passed,
# search included (it runs as postbuild). Any failure stops the script with the live site
# untouched: set -e, and the swap is the last step.
set -e

export DOCZILLA_OUT_DIR=.dist-next

npm install --no-audit --no-fund
npm run pull:docs
rm -rf .dist-next .dist-prev
npm run build

if [ -d dist ]; then mv dist .dist-prev; fi
mv .dist-next dist
rm -rf .dist-prev
