#!/bin/sh
# Packs the Foundry VTT add-on into the zip that Foundry downloads (the "download" address in its module.json).
set -e
cd "$(dirname "$0")/../foundry"
rm -f pf2e-character-builder-import.zip
zip -X -r pf2e-character-builder-import.zip pf2e-character-builder-import
