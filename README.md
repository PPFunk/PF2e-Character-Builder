# PF2E Character Builder

Character creation app for Pathfinder 2e (Player Core and Player Core 2) and Starfinder 2e (Player Core).

- Web app: React + TypeScript + Vite. `npm install`, `npm run dev`, `npm run build` (makes one self-contained `dist/index.html`). Tests: `npx vitest run`.
- Windows app: Electron wrapper in `desktop/`. `cd desktop && npm install && npm run dist:win` makes a zip in `desktop/release/`.
- iPhone, iPad, Mac, Android (website): every push to `main` publishes the web version to GitHub Pages (`.github/workflows/website.yml`), at https://ppfunk.github.io/PF2e-Character-Builder/. Add it to the home screen (iPhone: Share > Add to Home Screen; Mac Safari: File > Add to Dock). It works offline (`public/sw.js`) and updates itself.
- Mac app: Electron, built on GitHub's Macs by `.github/workflows/mac-app.yml` and attached to the `mac-latest` release (`PF2E-Character-Builder-Mac.dmg`). Not notarized, so macOS asks once in System Settings > Privacy & Security > Open Anyway.
- Updates: the Windows app checks `updates/manifest.json` in this repository (address set in `desktop/update-config.json`) and shows an Update button when a newer version is there. Publish one with `sh scripts/publish-update.sh` after a Windows build, then commit and push. This only works while the repository is public.
- Rules data comes from Archives of Nethys (`scripts/import_aon.py` for Pathfinder, `scripts/import_sf.py` for Starfinder).
- Foundry VTT: the "Foundry" button on a Pathfinder character saves a file (`src/engine/foundry.ts`), and the add-on in `foundry/pf2e-character-builder-import/` turns it into a character in Foundry's Pathfinder system. The add-on holds no rules content: it uses Foundry's own compendiums. After changing it, raise the version in its `module.json` and run `sh scripts/build_foundry_addon.sh`; Foundry installs the zip from `main`.
