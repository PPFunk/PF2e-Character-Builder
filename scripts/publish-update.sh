#!/bin/sh
# Copies the latest desktop build (desktop/app) into updates/ so the Windows app's Update button can find it.
# Run after `cd desktop && npm run dist:win`, then commit and push updates/.
set -e
cd "$(dirname "$0")/.."
mkdir -p updates
cp desktop/app/index.html updates/index.html
node -e "const v=require('./desktop/app/version.json').version;require('fs').writeFileSync('updates/manifest.json',JSON.stringify({version:v,url:'index.html'},null,2)+'\n');console.log('published update',v)"
