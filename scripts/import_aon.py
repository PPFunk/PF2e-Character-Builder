"""Download Player Core (remaster) text from Archives of Nethys and write src/rules/pf2e-text.ts.

Run from the project folder:  python3 scripts/import_aon.py
Other books: add --book and a key from BOOKS below, such as --book pc2 (Player Core 2) or --book hotw (Howl of the Wild).
Then run import_library.py, and last  python3 scripts/import_aon.py --traits
Only descriptive text is generated here. The game numbers (boosts, skills, HP) live in
src/rules/pf2e.ts, written by hand and checked against the same data.
"""
import json
import re
import sys
import urllib.request

URL = "https://elasticsearch.aonprd.com/aon/_search"
OUT = "src/rules/pf2e-text.ts"
FEATS_OUT = "src/rules/pf2e-feats.ts"
SPELLS_OUT = "src/rules/pf2e-spells.ts"
TRAITS_OUT = "src/rules/pf2e-traits.ts"
SENSES_OUT = "src/rules/pf2e-senses.ts"
ITEMS_OUT = "src/rules/pf2e-items.ts"
SUBCLASS_CATEGORIES = ["muse", "doctrine", "druidic-order", "hunters-edge", "racket", "patron", "arcane-school", "arcane-thesis"]
CLASSES = ["Bard", "Cleric", "Druid", "Fighter", "Ranger", "Rogue", "Witch", "Wizard"]


# Which book to import: its name on Archives of Nethys, the name shown in the files, the books whose entries to skip, and the
# subclass pages and classes to read. "--book pc2" imports Player Core 2, and so on; without it, Player Core.
CORE = ["Player Core", "Player Core 2", "GM Core"]
BOOKS = {
    "pc2": ("Player Core 2", "Player Core 2", CORE[:1], ["bloodline", "cause", "instinct", "methodology", "mystery", "research-field", "style"],
            ["Alchemist", "Barbarian", "Champion", "Investigator", "Monk", "Oracle", "Sorcerer", "Swashbuckler"]),
    "hotw": ("Howl of the Wild", "Howl of the Wild", CORE, ["muse", "patron", "lesson"], []),
    "tv": ("Treasure Vault (Remastered)", "Treasure Vault", CORE, [], []),
    "woi": ("War of Immortals", "War of Immortals", CORE, ["apparition", "practice", "ikon", "epithet", "instinct", "racket", "hunters-edge"], ["Animist", "Exemplar"]),
    "bc": ("Battlecry!", "Battlecry!", CORE, ["tactic", "bloodline", "implement", "innovation"], ["Commander", "Guardian"]),
    "roe": ("Rage of Elements", "Rage of Elements", CORE, ["element", "instinct"], ["Kineticist"]),
    "da": ("Dark Archive (Remastered)", "Dark Archive", CORE, ["conscious-mind", "subconscious-mind", "implement", "lesson", "mystery", "patron"], ["Psychic", "Thaumaturge"]),
    "gg": ("Guns & Gears (Remastered)", "Guns & Gears", CORE, ["innovation", "way"], ["Gunslinger", "Inventor"]),
}
KEY = sys.argv[sys.argv.index("--book") + 1] if "--book" in sys.argv else ""
SUFFIX = f"-{KEY}" if KEY else ""
BOOK, TITLE, SKIP = "Player Core", "Player Core", []
if KEY:
    OUT, FEATS_OUT, SPELLS_OUT, ITEMS_OUT = (p.replace("pf2e-", f"pf2e-{KEY}-") for p in (OUT, FEATS_OUT, SPELLS_OUT, ITEMS_OUT))
    BOOK, TITLE, SKIP, SUBCLASS_CATEGORIES, CLASSES = BOOKS[KEY]
# Books after Player Core 2 only offer the newest printing of anything.
NEWEST_ONLY = KEY not in ("", "pc2")
# Equipment the character builder's shop sells; import_library.py reads the rest.
SHOP_CATEGORIES = ("Adventuring Gear", "Assistive Items", "Alchemical Items")


def search(category):
    body = {
        "size": 3000,
        "query": {"bool": {
            # Exact match on any listed source: some Player Core entries list another book first.
            "must": [{"term": {"category": category}}, {"term": {"source.keyword": BOOK}}],
            "must_not": [{"term": {"source.keyword": b}} for b in SKIP],
        }},
    }
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        hits = json.load(r)["hits"]["hits"]
    return sorted((h["_source"] for h in hits if not (NEWEST_ONLY and hidden(h["_source"]))), key=lambda s: s["name"])


def versatile(s):
    """Versatile heritages (Ardande, Reflection...) have a full page under "ancestry" and a short, hidden one under "heritage"."""
    return "Versatile Heritage" in s["markdown"].split("\n", 1)[0]


def hidden(s):
    """An older printing, or the ancestry page of a versatile heritage: the app reads its heritage page instead."""
    if s["category"] == "ancestry":
        return versatile(s)
    return bool(s.get("exclude_from_search")) and s["category"] != "heritage"


def clean(md):
    md = re.sub(r'\{\{\w+ \S+ "([^"]*)"\}\}', r"\1", md)  # leftover links in some fields
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)  # links -> text
    md = re.sub(r"<[^>]+>", " ", md)  # tags
    md = md.replace("_", "")
    md = md.replace("ne’erdo- well", "ne’er-do-well").replace(" .", ".")
    return " ".join(md.split())


def action_variants(md):
    """Puts each "1 action / 2 actions / 3 actions" choice (like Heal's) on its own line, starting with a
    marker such as [[Two Actions]] that the app shows as an action heading."""
    return re.sub(r'(?:<br\s*/?>|\n)\s*<actions string="([^"]+)"\s*/>\s*', r'\n[[\1]] ', md)


def body(md):
    """Text after the Source line."""
    md = md.split("</column>", 1)[-1] if "</column>" in md else md.split("pg. ", 1)[1].split("\n", 1)[1]
    return clean(md)


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def section(md, title):
    m = re.search(re.escape(title) + r"</title>\s*(.+?)\s*<title", md, re.S)
    return clean(m.group(1)) if m else ""


def whole_sentences(s):
    """The site cuts long summaries off mid-sentence: finish the last sentence from the page's own text."""
    start = clean(s["summary"]).removesuffix("…").rstrip()
    page = clean(s["markdown"])
    at = page.find(start)
    end = page.find(". ", at + len(start)) if at >= 0 else -1
    return page[at:end + 1] if end >= 0 else clean(s["summary"])


def with_actions(md, ids={}):
    """Puts the text of the actions a page points at (a gunslinger way's deeds) where the page points at them."""
    wanted = re.findall(r'<document [^>]*id="(action-\d+)"[^>]*/>', md)
    if wanted and not ids:
        body = {"size": 5000, "query": {"bool": {"filter": [{"term": {"category": "action"}}, {"term": {"source.keyword": BOOK}}]}}}
        req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as r:
            ids.update({h["_source"]["id"]: h["_source"] for h in json.load(r)["hits"]["hits"]})

    def put(m):
        a = ids[m.group(1)]
        head, _, rest = a["markdown"].partition("\n---\n")
        extras = "\n".join(f"**{k}** {v}" for k, v in re.findall(r"\*\*(Requirements|Trigger|Frequency|Cost)\*\*([^\n]+)", head))
        cost = f" [{a['actions']}]" if a.get("actions") else ""
        return f"\n**{a['name']}**{cost}\n{extras}\n{rest}\n"
    return re.sub(r'<document [^>]*id="(action-\d+)"[^>]*/>', put, md)


def main():
    out = {"ancestries": {}, "heritages": {}, "backgrounds": {}, "classes": {}}
    for s in search("ancestry"):
        out["ancestries"][slug(s["name"])] = {"summary": whole_sentences(s) if NEWEST_ONLY else clean(s["summary"]), "url": s["url"],
                                              **({"name": s["name"], "text": body(s["markdown"])[:1200]} if SUFFIX else {})}
    for s in search("heritage"):
        out["heritages"][slug(s["name"])] = {"name": s["name"], "text": body(s["markdown"]), "rarity": s["rarity"], "url": s["url"]}
    for s in search("background"):
        text = body(s["markdown"])
        flavor = re.split(r"Choose two (?:attribute|ability) boosts", text)[0].strip()
        out["backgrounds"][slug(s["name"])] = {"name": s["name"], "summary": flavor, "rules": text[len(flavor):].strip(), "url": s["url"],
                                               **({"rarity": s["rarity"], "attributes": s.get("attribute") or [], "skills": s.get("skill") or [], "feats": s.get("feat") or []} if SUFFIX else {})}
    for s in search("class"):
        md = s["markdown"]
        # Some classes have a Pathfinder Society note in italics before the introduction.
        intro = re.search(r"pg\. \d+\s*\n\s*\n(?:_\[\*\*PFS Note.+?_\s*\n\s*\n)?_(.+?)_\s*\n", md, re.S)
        out["classes"][slug(s["name"])] = {
            "intro": clean(intro.group(1)) if intro else "",
            "combat": section(md, "During Combat Encounters..."),
            "social": section(md, "During Social Encounters..."),
            "exploring": section(md, "While Exploring..."),
            "url": s["url"],
        }
    out["subclasses"] = {}
    for cat in SUBCLASS_CATEGORIES:
        out["subclasses"][cat] = {}
        for s in search(cat):
            name = re.sub(r"^School of (the )?", "", s["name"])
            name = re.sub(r"^Way of the | (Instinct|Methodology|Research Field|Style)$", "", name) if SUFFIX else name
            old = out["subclasses"][cat].get(slug(name))
            if old and old["url"] == newest(old["url"], s["url"]):  # two printings (the Time mystery)
                continue
            out["subclasses"][cat][slug(name)] = {"name": name, "text": no_table(feat_body_plain(with_actions(s["markdown"]))), "url": s["url"],
                                                  **({"tacticType": s["tactic_type"], "actions": s.get("actions") or ""} if cat == "tactic" else {})}
    counts = {k: len(v) for k, v in out.items()}
    print("Fetched", counts, file=sys.stderr)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// GENERATED by scripts/import_aon.py from Archives of Nethys (" + TITLE + (", remastered" if not SUFFIX else "") + ").\n")
        f.write("// Pathfinder " + TITLE + " text is used under the ORC License. Do not edit by hand.\n\n")
        for key, value in out.items():
            f.write(f"export const {key} = {json.dumps(value, ensure_ascii=False, indent=1)} as const;\n\n")


def newest(*urls):
    return max(urls, key=lambda u: int(re.search(r"ID=(\d+)", u).group(1)))


def feat_body(md):
    """The rules text of a feat or class feature, without side boxes and 'leads to' lists."""
    md = md.split("\n---\n", 1)[-1]
    md = re.split(r'<title level="2"', md)[0]
    md = re.sub(r"<details.*?</details>", "", md, flags=re.S)
    md = re.sub(r"<aside.*?</aside>", "", md, flags=re.S)
    md = action_variants(md)
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"<[^>]+>", " ", md)
    md = md.replace("_", "")
    lines = [" ".join(l.split()) for l in md.split("\n")]
    text = "\n".join(l for l in lines if l)
    return text.strip()


def feat_body_plain(md):
    """Text after the Source line, keeping line breaks."""
    md = md.split("pg. ", 1)[1].split("\n", 1)[1]
    md = re.sub(r"<details.*?</details>", "", md, flags=re.S)
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"<[^>]+>", " ", md).replace("_", "")
    lines = [" ".join(l.split()) for l in md.split("\n")]
    return "\n".join(l for l in lines if l).strip()


def feats():
    out = []
    for s in search("feat"):
        traits = [t for t in s.get("trait", []) if t not in ("Uncommon", "Rare")]
        if "Archetype" in traits:
            continue  # archetype and multiclass feats are not in the app yet
        num = re.search(r"ID=(\d+)", s["url"]).group(1)
        body = feat_body(s["markdown"])
        out.append({
            "id": f"{slug(s['name'])}-{num}",
            "name": s["name"],
            "level": s["level"],
            "traits": traits,
            "rarity": s["rarity"],
            "actions": s.get("actions") or "",
            "prerequisites": clean(s.get("prerequisite") or ""),
            "trigger": clean(s.get("trigger") or ""),
            "requirements": clean(s.get("requirement") or ""),
            "frequency": clean(s.get("frequency") or ""),
            "text": body,
            "multiple": bool(re.search(r"select this feat (more than once|multiple times)", s["markdown"])),
            "url": s["url"],
        })
    features = {}
    for s in search("class-feature"):
        c = s.get("class")
        c = c[0] if isinstance(c, list) else c
        if c not in CLASSES:
            continue
        features.setdefault(c.lower(), {})[s["name"]] = {"level": s.get("level") or 1, "name": s["name"], "text": feat_body(s["markdown"])}
    for c in features:
        features[c] = sorted(features[c].values(), key=lambda f: (f["level"], f["name"]))
    print("Fetched", len(out), "feats and", sum(len(v) for v in features.values()), "class features", file=sys.stderr)
    with open(FEATS_OUT, "w", encoding="utf-8") as f:
        f.write("// GENERATED by scripts/import_aon.py from Archives of Nethys (" + TITLE + (", remastered" if not SUFFIX else "") + ").\n")
        f.write("// Pathfinder " + TITLE + " text is used under the ORC License. Do not edit by hand.\n")
        f.write("import type { FeatDef } from './types';\n\n")
        f.write(f"export const feats: FeatDef[] = {json.dumps(out, ensure_ascii=False, indent=0)};\n\n")
        f.write(f"export const classFeatures: Record<string, {{ level: number; name: string; text: string }}[]> = {json.dumps(features, ensure_ascii=False, indent=0)};\n")


def spell_body(md):
    """Rules text of a spell, including heightened entries, keeping line breaks."""
    md = re.split(r'<title\s+level="2"', md)[0]
    md = re.sub(r"<details.*?</details>", "", md, flags=re.S)
    md = re.sub(r"<aside.*?</aside>", "", md, flags=re.S)
    md = action_variants(md)
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"<[^>]+>", " ", md).replace("_", "")
    lines = [" ".join(l.split()) for l in md.split("\n")]
    return "\n".join(l for l in lines if l and l != "---").strip()


def spells():
    out = []
    for s in search("spell"):
        md = s["markdown"]
        head, _, rest = md.partition("\n---\n")
        stats = {}
        for key in ("Range", "Area", "Targets", "Duration", "Defense", "Cast", "Trigger", "Requirements"):
            m = re.search(r"\*\*" + key + r"\*\*\s*(?!\*\*)(.+?)(?=\n\n|\*\*|</row>|$)", head, re.S)
            if m:
                stats[key.lower()] = clean(m.group(1))
        num = re.search(r"ID=(\d+)", s["url"]).group(1)
        out.append({
            "id": f"{slug(s['name'])}-{num}",
            "name": s["name"],
            "rank": s["level"],
            "type": s.get("spell_type") or "Spell",
            "traditions": s.get("tradition") or [],
            "traits": [t for t in s.get("trait", []) if t not in ("Uncommon", "Rare", "Cantrip", "Focus")],
            "rarity": s["rarity"],
            "actions": s.get("actions") or "",
            **stats,
            "summary": clean(s.get("summary") or ""),
            "text": spell_body(rest),
            "url": s["url"],
        })
    print("Fetched", len(out), "spells", file=sys.stderr)
    with open(SPELLS_OUT, "w", encoding="utf-8") as f:
        f.write("// GENERATED by scripts/import_aon.py from Archives of Nethys (" + TITLE + (", remastered" if not SUFFIX else "") + ").\n")
        f.write("// Pathfinder " + TITLE + " text is used under the ORC License. Do not edit by hand.\n")
        f.write("import type { SpellDef } from './types';\n\n")
        f.write(f"export const spells: SpellDef[] = {json.dumps(out, ensure_ascii=False, indent=0)};\n")


def traits():
    """Short rules text for every trait shown in the app, preferring the Player Core (remaster) wording."""
    used = set()
    def every_book(path):
        return [path, *(path.replace("pf2e-", f"pf2e-{key}-") for key in BOOKS)]
    for path in (*every_book(FEATS_OUT), *every_book(SPELLS_OUT)):
        with open(path, encoding="utf-8") as f:
            src = f.read()
        for block in re.findall(r'"traits": \[(.*?)\]', src, re.S):
            used.update(json.loads("[" + block + "]"))
    used.update(["Uncommon", "Rare"])
    # Item traits carry values ("Deadly d10", "Thrown 10 ft."); the description is under the base name.
    for path in every_book(ITEMS_OUT):
      with open(path, encoding="utf-8") as f:
        for block in re.findall(r'"traits": \[(.*?)\]', f.read(), re.S):
            for tr in json.loads("[" + block + "]"):
                used.add(re.sub(r" (d\d+|\d+.*|[A-Z]|[a-z]+)$", "", tr))
                used.add(tr.split(" ")[0])
    # Magic items and other library gear. (Starfinder's own traits have no page here and are skipped.)
    with open("src/rules/library-data.ts", encoding="utf-8") as f:
        library = f.read().split("export const libraryItems", 1)[1].split("\nexport const", 1)[0]
    for block in re.findall(r'"traits": \[(.*?)\]', library, re.S):
        used.update(json.loads("[" + block + "]"))
    body = {"size": 5000, "query": {"term": {"category": "trait"}}}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        hits = [h["_source"] for h in json.load(r)["hits"]["hits"]]
    def score(s):
        return (s.get("primary_source") == "Player Core", not s.get("remaster_id"), s.get("primary_source") == "Player Core 2",
                s.get("primary_source") in [b[0] for b in BOOKS.values()])
    best = {}
    for s in hits:
        n = s["name"]
        if n in used and (n not in best or score(s) > score(best[n])):
            best[n] = s
    out = {}
    for n, s in sorted(best.items()):
        md = s["markdown"].split("\n", 1)[1]
        md = re.sub(r"\*\*Source\*\*[^\n]*\n", "", md)
        out[n] = {"text": feat_body_plain_noheader(md), "url": s["url"]}
    missing = sorted(used - set(out))
    print("Fetched", len(out), "traits; no text for", missing, file=sys.stderr)
    with open(TRAITS_OUT, "w", encoding="utf-8") as f:
        f.write("// GENERATED by scripts/import_aon.py from Archives of Nethys. Do not edit by hand.\n")
        f.write(f"export const traitText: Record<string, {{ text: string; url: string }}> = {json.dumps(out, ensure_ascii=False, indent=0)};\n")


# Player Core rules pages for senses and movement types shown on the character sheet.
SENSE_RULES = {"Precise Senses": 2406, "Imprecise Senses": 2407, "Darkvision": 2410, "Low-Light Vision": 2411, "Scent": 2412,
               "Burrow Speed": 2348, "Climb Speed": 2349, "Fly Speed": 2350, "Swim Speed": 2351}


def senses():
    """Rules text for senses (darkvision, scent...) and movement types (swim, fly...)."""
    body = {"size": 20, "query": {"ids": {"values": [f"rules-{i}" for i in SENSE_RULES.values()]}}}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        hits = {h["_source"]["url"]: h["_source"] for h in json.load(r)["hits"]["hits"]}
    out = {}
    for name, i in SENSE_RULES.items():
        s = hits[f"/Rules.aspx?ID={i}"]
        md = s["markdown"].split("\n", 1)[1]
        md = re.sub(r"\*\*Source\*\*[^\n]*\n", "", md)
        out[name] = {"text": feat_body_plain_noheader(md), "url": s["url"]}
    with open(SENSES_OUT, "w", encoding="utf-8") as f:
        f.write("// GENERATED by scripts/import_aon.py from Archives of Nethys. Do not edit by hand.\n")
        f.write(f"export const senseText: Record<string, {{ text: string; url: string }}> = {json.dumps(out, ensure_ascii=False, indent=0)};\n")


def no_table(text):
    """Drops a table that came through as one jumbled line under its "## Table" title (the inventor's armor
    statistics, which the app offers as a choice instead)."""
    return re.sub(r"\n## Table [^\n]*\n[^\n]*", "", text)


def version_text(s):
    """What one version of an item (Lesser, Greater...) does, in full: the part of the page under its own heading."""
    parts = re.split(r'(<title\s+level="2"[^>]*>.*?</title>)', s["markdown"], flags=re.S)
    for title, block in zip(parts[1::2], parts[2::2]):
        if clean(title) == s["name"]:
            block = re.sub(r"\*\*(Source|Price|Bulk|Hands)\*\*[^\n]*", "", re.sub(r"<traits>.*?</traits>", "", block, flags=re.S))
            return spell_body(block)
    return ""


def items():
    """Weapons, armor, shields and adventuring gear from Player Core, with prices in copper pieces."""
    out, seen = [], set()
    def base(s, kind):
        num = re.search(r"ID=(\d+)", s["url"]).group(1)
        return {
            "id": f"{kind}-{slug(s['name'])}-{num}", "name": s["name"], "kind": kind,
            "price": s.get("price") or 0, "bulk": s.get("bulk") or 0, "level": s.get("level") or 0,
            "rarity": s.get("rarity", "common"), "traits": [re.sub(r"\bD(?=\d)", "d", t) for t in s.get("trait_raw") or []],
            "summary": clean(s.get("summary") or "").replace(" …", "…"), "url": s["url"],
            "text": spell_body(s["markdown"].partition("\n---\n")[2]),
            **({"version": v} if (v := version_text(s)) else {}),
        }
    for s in search("weapon"):
        if s["name"] == "Fist":
            continue
        d = base(s, "ammo" if s.get("weapon_category") == "Ammunition" else "weapon")
        d.update({k: v for k, v in {
            "damage": s.get("damage"), "hands": s.get("hands"), "category": s.get("weapon_category"),
            "group": s.get("weapon_group"), "ranged": s.get("weapon_type") == "Ranged", "range": s.get("range"),
            "reload": s.get("reload_raw"), "ammunition": s.get("ammunition"),
        }.items() if v not in (None, "")})
        out.append(d)
    for s in search("armor"):
        if s["name"] == "Unarmored":
            continue
        d = base(s, "armor")
        sp = re.search(r"-?\d+", s.get("speed_penalty") or "")
        d.update({"category": s.get("armor_category"), "group": s.get("armor_group"), "ac": s.get("ac") or 0,
                  "dexCap": s.get("dex_cap") if s.get("dex_cap") is not None else 5, "checkPenalty": s.get("check_penalty") or 0,
                  "speedPenalty": int(sp.group(0)) if sp else 0, "strength": s.get("strength") or 0})
        out.append(d)
    for s in search("shield"):
        d = base(s, "shield")
        sp = re.search(r"-?\d+", s.get("speed_penalty") or "")
        d.update({"ac": s.get("ac") or 0, "hardness": s.get("hardness") or 0, "hp": s.get("hp") or 0, "speedPenalty": int(sp.group(0)) if sp else 0})
        out.append(d)
    for s in sorted(search("equipment"), key=lambda s: (s["name"], s.get("price") is None)):
        if s.get("item_category") not in SHOP_CATEGORIES or s["name"] == "Clothing (Explorer's)":
            continue
        # A reprinted item has a page for each printing: keep both, rules/all.ts offers the newest.
        if (s["name"], s["url"]) in seen:
            continue
        seen.add((s["name"], s["url"]))
        out.append(base(s, "gear"))
    names = {d["name"] for d in out}
    # Drop group entries like "Lantern" that only list variants such as "Lantern (Hooded)".
    out = [d for d in out if d["price"] or d["kind"] != "gear" or not any(n.startswith(d["name"] + " (") for n in names)]
    print("Fetched", len(out), "items", file=sys.stderr)
    with open(ITEMS_OUT, "w", encoding="utf-8") as f:
        f.write("// GENERATED by scripts/import_aon.py from Archives of Nethys (" + TITLE + (", remastered" if not SUFFIX else "") + ").\n")
        f.write("// Pathfinder " + TITLE + " text is used under the ORC License. Do not edit by hand.\n")
        f.write("import type { ItemDef } from './types';\n\n")
        f.write(f"export const items: ItemDef[] = {json.dumps(out, ensure_ascii=False, indent=0)};\n")


def feat_body_plain_noheader(md):
    md = re.split(r'<title level="2"', md)[0]
    md = re.sub(r"<details.*?</details>", "", md, flags=re.S)
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"<[^>]+>", " ", md).replace("_", "")
    lines = [" ".join(l.split()) for l in md.split("\n")]
    return "\n".join(l for l in lines if l and l != "---").strip()


if __name__ == "__main__":
    if "--traits" in sys.argv:
        traits()
        sys.exit()
    if "--senses" in sys.argv:
        senses()
        sys.exit()
    if "--items" in sys.argv:
        items()
        sys.exit()
    if "--spells" not in sys.argv:
        if KEY != "tv":  # Treasure Vault has no ancestries, backgrounds or classes
            main()
        feats()
    spells()
    items()
    if not SUFFIX:
        senses()
