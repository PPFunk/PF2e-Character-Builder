# Licenses and credits

The app shows this same text on its "Licenses and credits" page (start screen and character list).

## Paizo Community Use Policy

PF2E Character Builder uses trademarks and/or copyrights owned by Paizo Inc., which are used under Paizo's Community Use Policy. We are expressly prohibited from charging you to use or access this content. PF2E Character Builder is not published, endorsed, or specifically approved by Paizo Inc. For more information about Paizo's Community Use Policy, please visit paizo.com/communityuse. For more information about Paizo Inc. and Paizo products, please visit paizo.com.

Pathfinder and Starfinder are registered trademarks of Paizo Inc.

## ORC License

**ORC Notice.** This product is licensed under the ORC License held in the Library of Congress at TX 9-307-067 and available online at various locations including paizo.com/orclicense, azoralaw.com/orclicense, and others. All warranties are disclaimed as set forth therein.

**Attribution.** This product is based on the following Licensed Material:

- Pathfinder Player Core © 2023, Paizo Inc. Designed by Logan Bonner, Jason Bulmahn, Stephen Radney-MacFarland, and Mark Seifter.
- Pathfinder Player Core 2 © 2024, Paizo Inc.
- Pathfinder Howl of the Wild © 2024, Paizo Inc.
- Pathfinder Treasure Vault (Remastered) © 2025, Paizo Inc.
- Pathfinder Rage of Elements © 2023, Paizo Inc.
- Pathfinder War of Immortals © 2024, Paizo Inc.
- Pathfinder Battlecry! © 2025, Paizo Inc.
- Pathfinder Dark Archive (Remastered) © 2026, Paizo Inc.
- Pathfinder Guns & Gears (Remastered) © 2025, Paizo Inc.
- Pathfinder GM Core © 2023, Paizo Inc. (magic items; starting wealth for characters above 1st level and encounter XP budgets, in both games; GM screen).
- Pathfinder Monster Core © 2024, Paizo Inc. (creatures in the encounter builder).
- Starfinder Player Core © 2025, Paizo Inc.
- Starfinder GM Core © 2025, Paizo Inc. (GM screen).
- Starfinder Alien Core © 2025, Paizo Inc. (creatures in the encounter builder).
- Starfinder GM Core © 2025, Paizo Inc. (optional campaign rules). Pathfinder's optional rules are from Pathfinder GM Core.

If you use our Licensed Material in your own published works, please credit us as follows: PF2E Character Builder © 2026.

**Reserved Material.** Reserved Material elements in this product include all elements designated as Reserved Material under the ORC License, including the app's own artwork. The icons are not part of it; they are credited below.

**Expressly Designated Licensed Material.** This product contains no Expressly Designated Licensed Material.

## Icons

Icons made by Andy Meneely, Carl Olsen, Caro Asercion, Cathelineau, DarkZaitzev, Delapouite, John Colburn, Lorc, Lucasms, Quoting, Sbed and Skoll, from [game-icons.net](https://game-icons.net), used under the [Creative Commons Attribution 3.0 license (CC BY 3.0)](https://creativecommons.org/licenses/by/3.0/). The icons were recolored to match the app.

They are imported by `scripts/import_icons.py`, which also updates the artists shown in the app. The app's home screen icon, dice and small buttons (arrows, cloud, lock) are the app's own drawings.

## Adding books or game systems

Each loaded book needs a `credit` line in `src/rules/sources.ts`; each game system lists its credits in `src/systems/index.ts`. Add each new book there and to this file. The app must stay free to keep using the Community Use Policy.

Rules text comes from Archives of Nethys: Pathfinder from 2e.aonprd.com, Starfinder from 2e.aonsrd.com.
