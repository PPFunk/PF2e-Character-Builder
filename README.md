# PF2E Character Builder

Character creation app for Pathfinder 2e (Player Core and Player Core 2) and Starfinder 2e (Player Core).

- Web app: React + TypeScript + Vite. `npm install`, `npm run dev`, `npm run build` (makes one self-contained `dist/index.html`). Tests: `npx vitest run`.
- Windows app: Electron wrapper in `desktop/`. `cd desktop && npm install && npm run dist:win` makes a zip in `desktop/release/`.
- Updates: the Windows app checks `updates/manifest.json` in this repository (address set in `desktop/update-config.json`) and shows an Update button when a newer version is there. Publish one with `sh scripts/publish-update.sh` after a Windows build, then commit and push. This only works while the repository is public.
- Rules data comes from Archives of Nethys (`scripts/import_aon.py` for Pathfinder, `scripts/import_sf.py` for Starfinder).
