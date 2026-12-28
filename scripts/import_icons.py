"""Build src/icon-art.ts from the game-icons.net collection (CC BY 3.0, credit required).

Run from the project folder:  python3 scripts/import_icons.py
To add or change an icon: edit ICONS below (the app's name for it, then the icon's name on game-icons.net,
as artist/name when several artists drew one with that name) and run this again.
The artists are written to the file too, and the Licenses page credits them from there.
"""
import io
import json
import re
import tarfile
import urllib.request

SOURCE = "https://codeload.github.com/game-icons/icons/tar.gz/refs/heads/master"
# Folder names in the collection that aren't simply the artist's name.
ARTISTS = {"darkzaitzev": "DarkZaitzev"}

ICONS = {
    "human": "barbarian",
    "elf": "woman-elf-face",
    "dwarf": "dwarf-face",
    "halfling": "hobbit-door",
    "gnome": "bad-gnome",
    "goblin": "goblin",
    "leshy": "sprout",
    "orc": "orc-head",
    "athamaru": "fish-monster",
    "animal": "wolf-howl",
    "centaur": "centaur",
    "merfolk": "mermaid",
    "minotaur": "minotaur",
    "surki": "long-antennae-bug",
    "anglerfish": "angler-fish",
    "sharkFin": "shark-fin",
    "coral": "coral",
    "beetleWings": "flying-beetle",
    "carapace": "beetle-shell",
    "horseHead": "delapouite/horse-head",
    "hoof": "hoof",
    "deerHead": "deer-head",
    "featherWing": "feathered-wing",
    "ghost": "lorc/ghost",
    "bullHorns": "bull-horns",
    "maze": "lorc/maze",
    "porcupine": "porcupinefish",
    "tropicalFish": "tropical-fish",
    "fishSchool": "school-of-fish",
    "sail": "sailboat",
    "monkey": "monkey",
    "swimmer": "sperm-whale",
    "stoneSlab": "stone-wall",
    "zoophonia": "wolf-howl",
    "catfolk": "lynx-head",
    "hobgoblin": "goblin-head",
    "kholo": "hyena-head",
    "kobold": "spiked-dragon-head",
    "lizardfolk": "ninja-velociraptor",
    "ratfolk": "rat",
    "tengu": "kenku-head",
    "tripkee": "frog",
    "star": "round-star",
    "compass": "compass",
    "hourglass": "hourglass",
    "snowflake": "snowflake-2",
    "eyeDark": "night-vision",
    "eye": "eyeball",
    "seer": "third-eye",
    "woodland": "three-leaves",
    "flame": "flame",
    "rock": "mountains",
    "drop": "drop",
    "heartShield": "heart-shield",
    "hillock": "hobbit-dwelling",
    "moon": "lorc/moon",
    "ear": "elf-ear",
    "ancientRune": "rune-stone",
    "sun": "lorc/sun",
    "shield": "checked-shield",
    "cactus": "cactus",
    "palette": "palette",
    "twoEyes": "semi-closed-eye",
    "skull": "death-skull",
    "pick": "war-pick",
    "tusk": "boar-tusks",
    "sparkle": "sparkles",
    "fruit": "shiny-apple",
    "mushroom": "mushroom-gills",
    "gourd": "pumpkin",
    "claws": "claw-slashes",
    "jaw": "fangs",
    "drumstick": "chicken-leg",
    "brokenClover": "shamrock",
    "fallingLeaf": "falling-leaf",
    "lotus": "lotus",
    "halo": "angel-wings",
    "rain": "raining",
    "roots": "tree-roots",
    "wave": "waves",
    "scent": "nose-side",
    "bone": "broken-bone",
    "vine": "curling-vines",
    "spring": "fountain",
    "trees": "pine-tree",
    "candle": "candle-flame",
    "hoop": "acrobatic",
    "paw": "paw-print",
    "hammer": "anvil-impact",
    "brush": "paint-brush",
    "bandana": "bandana",
    "mug": "beer-stein",
    "scales": "scales",
    "target": "archery-target",
    "mask": "domino-mask",
    "pot": "camp-cooking-pot",
    "key": "lorc/key",
    "eyeTriangle": "all-seeing-eye",
    "magnifier": "magnifying-glass",
    "scroll": "scroll-unfurled",
    "masks": "drama-masks",
    "wheat": "wheat",
    "medic": "first-aid-kit",
    "crystalBall": "crystal-ball",
    "dice": "perspective-dice-six-faces-random",
    "helmet": "visored-helm",
    "spear": "spears",
    "mortar": "pestle-mortar",
    "lantern": "old-lantern",
    "bow": "high-shot",
    "crate": "wooden-crate",
    "fist": "lorc/fist",
    "coins": "two-coins",
    "crown": "lorc/crown",
    "tent": "camping-tent",
    "chain": "crossed-chains",
    "prayer": "prayer",
    "anchor": "anchor",
    "book": "open-book",
    "spyglass": "spyglass",
    "pouch": "knapsack",
    "apple": "apple-seeds",
    "gear": "gears",
    "sword": "crossed-swords",
    "hood": "hood",
    "wizardHat": "pointy-hat",
    "lyre": "lyre",
    "oak": "oak-leaf",
    "cauldron": "lorc/cauldron",
    "flask": "bubbling-flask",
    "axe": "battle-axe",
    "griffinShield": "griffin-shield",
    "sunPriest": "sun-priest",
    "burningEye": "burning-eye",
    "glowingHands": "glowing-hands",
    "fencer": "fencer",
    "lightning": "lightning-trio",
    "portal": "magic-portal",
    "staff": "wizard-staff",
    "subclass": "tree-branch",
    "spells": "spell-book",
    "cog": "lorc/cog",
    "android": "android-mask",
    "barathu": "jellyfish",
    "kasatha": "cowled",
    "lashunta": "brain",
    "pahtra": "saber-toothed-cat-head",
    "shirren": "long-antennae-bug",
    "skittermander": "lorc/paw",
    "vesk": "lizardman",
    "ysoki": "lorc/mouse",
    "borai": "half-dead",
    "prismeni": "cut-diamond",
    "envoy": "megaphone",
    "mystic": "psychic-waves",
    "operative": "pistol-gun",
    "solarian": "sun-radiations",
    "soldier": "machine-gun",
    "witchwarper": "vortex",
    "planet": "ringed-planet",
    "rocket": "rocket",
    "chip": "microchip",
    "emblemSf2e": "star-formation",
    "emblemPf2e": "dice-twenty-faces-twenty",
    "portrait": "character",
    "shieldAc": "sbed/shield",
    "hp": "hearts",
    "speed": "walking-boot",
    "size": "resize",
    "language": "talk",
    "skill": "skills",
    "boosts": "upgrade",
    "sheet": "scroll-quill",
    "crossedSwords": "sword-clash",
    "campfire": "campfire",
    "speech": "conversation",
}

HEAD = ("// GENERATED by scripts/import_icons.py from https://game-icons.net. Do not edit by hand.\n"
        "// Icons by the artists listed in ICON_ARTISTS, under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/).\n")


def main():
    with urllib.request.urlopen(SOURCE, timeout=120) as r:
        tar = tarfile.open(fileobj=io.BytesIO(r.read()))
    files = {}
    for member in tar.getmembers():
        m = re.fullmatch(r"[^/]+/([^/]+)/([^/]+)\.svg", member.name)
        if m:
            files.setdefault(m[2], {})[m[1]] = member
    art, artists = {}, set()
    for name, icon in ICONS.items():
        folder, _, icon_name = icon.rpartition("/")
        found = files[icon_name]
        if not folder:
            assert len(found) == 1, f"{icon} was drawn by {', '.join(found)}: write artist/{icon}"
            folder = next(iter(found))
        member = found[folder]
        svg = tar.extractfile(member).read().decode()
        # The first path is the black background; the drawing is every path after it.
        paths = [d for d in re.findall(r'<path\b[^>]*?\bd="([^"]+)"', svg) if d != "M0 0h512v512H0z"]
        assert paths, icon
        # Joined into one path: start each part from 0 0, so a relative first move stays in place.
        art[name] = "M0 0".join(paths)
        artists.add(ARTISTS.get(folder, folder.replace("-", " ").title()))
    with open("src/icon-art.ts", "w") as f:
        f.write(HEAD)
        f.write(f"export const ICON_ARTISTS = {json.dumps(sorted(artists))};\n\n")
        f.write("/** Path data on a 512 x 512 canvas. */\nexport const ICON_ART: Record<string, string> = {\n")
        for name, d in art.items():
            f.write(f"  {name}: {json.dumps(d)},\n")
        f.write("};\n")
    print(len(art), "icons by", ", ".join(sorted(artists)))


if __name__ == "__main__":
    main()
