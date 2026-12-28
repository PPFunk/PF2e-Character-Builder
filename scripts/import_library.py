"""Download the parts of the core books that only the Player Tools library shows.

Run from the project folder, after import_aon.py and import_sf.py:  python3 scripts/import_library.py
Writes src/rules/library-data.ts:
  libraryItems     equipment the character builder's shop doesn't sell (potions, staves, augmentations, services...)
  alsoInGmCore     links of Player Core 2 items that GM Core prints too
  gearSections     which section of the book the shop's gear belongs to, by link
  rituals          the rituals at the end of the spells chapter
  ancestryLore     each ancestry's full write-up
  archetypes       archetypes with their feats; archetypeFeats holds the archetypes' own feats
  skillText        what each skill is for
  conditions       every condition, in full
  moreDomains      domains printed in Starfinder Player Core (the others come from import_deities.py)
  faiths           Starfinder faiths and philosophies that aren't gods, so the builder doesn't offer them
"""
import html
import json
import re
import sys
import urllib.request

sys.path.insert(0, "scripts")
import import_aon as A  # noqa: E402  (reuses the text clean-up helpers)

OUT = "src/rules/library-data.ts"
HOST = "https://elasticsearch.aonprd.com/"
SF_SITE = "https://2e.aonsrd.com"
# (index, book on Archives of Nethys, book id in rules/sources.ts, books whose entries to skip)
BOOKS = [("aon", "Player Core", "player-core", []), ("aon", "Player Core 2", "player-core-2", ["Player Core"]),
         ("aonsf", "Player Core", "sf-player-core", []),
         ("aon", "Howl of the Wild", "howl-of-the-wild", A.CORE), ("aon", "Treasure Vault (Remastered)", "treasure-vault", A.CORE),
         ("aon", "War of Immortals", "war-of-immortals", A.CORE), ("aon", "Battlecry!", "battlecry", A.CORE), ("aon", "Rage of Elements", "rage-of-elements", A.CORE),
         ("aon", "Dark Archive (Remastered)", "dark-archive", A.CORE), ("aon", "Guns & Gears (Remastered)", "guns-and-gears", A.CORE)]
# GM Core only adds equipment. What Player Core 2 also prints comes from there, and is listed in alsoInGmCore.
GM_CORE = ("aon", "GM Core", "gm-core", ["Player Core", "Player Core 2"])
# Sections that are split up in the app: Archives of Nethys files them under one name.
SPLIT_SECTIONS = ("Alchemical Items", "Consumables", "Upgrades", "Runes")
# Books where an item can have a second, older page.
ONE_PAGE = ("howl-of-the-wild", "treasure-vault", "war-of-immortals", "battlecry", "rage-of-elements", "dark-archive", "guns-and-gears")
FILES = ("pf2e", "sf2e", *(f"pf2e-{key}" for key in A.BOOKS))
SHOP_FILES = [f"src/rules/{b}-items.ts" for b in FILES]
FEAT_FILES = [f"src/rules/{b}-feats.ts" for b in FILES]


def search(index, book, skip, category):
    return fetch(index, {"bool": {
        "must": [{"term": {"category": category}}, {"term": {"source.keyword": book}}],
        "must_not": [{"term": {"source.keyword": b}} for b in skip],
    }})


def fetch(index, query):
    body = {"size": 3000, "query": query}
    req = urllib.request.Request(f"{HOST}{index}/_search", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        hits = json.load(r)["hits"]["hits"]
    return sorted((h["_source"] for h in hits), key=lambda s: s["name"])


def table(m):
    """A table as lines of "| cell | cell", which the app draws as a table again."""
    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", m.group(0), re.S)
    cells = [[A.clean(c).replace("**", "") for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", r, re.S)] for r in rows]
    return "\n" + "\n".join("| " + " | ".join(c) for c in cells if any(c)) + "\n"


def text(md):
    """Readable lines: "## " headings, "• " bullets, "| " table rows, [[Single Action]] icons, **labels**."""
    md = re.sub(r"<details.*?</details>|<aside.*?</aside>", "", md, flags=re.S)
    md = re.sub(r"<table.*?</table>", table, md, flags=re.S)
    md = re.sub(r"<title[^>]*>(.*?)</title>", lambda m: "\n## " + A.clean(m.group(1)) + "\n", md, flags=re.S)
    md = re.sub(r'<actions string="([^"]*)"\s*/>', lambda m: f" [[{m.group(1)}]] " if m.group(1) else " ", md)
    md = re.sub(r"<li[^>]*>", "\n• ", md)
    md = re.sub(r"</li>|<br\s*/?>", "\n", md)
    md = re.sub(r"\[([^\[\]]+)\]\([^)]*\)", r"\1", md)
    md = html.unescape(re.sub(r"<[^>]+>", " ", md)).replace("_", "").replace("%%> ", "")
    lines = [re.sub(r" ([.,;)])", r"\1", " ".join(line.split())) for line in md.split("\n")]
    return "\n".join(line for line in lines if line and line not in ("---", "•", "##") and not line.startswith("**PFS Note**"))


def drop_labels(md, *labels):
    for label in labels:
        md = re.sub(r"\*\*" + re.escape(label) + r"\*\*[^\n]*", "", md)
    return md


def entry(s, source, actions):
    """One library entry: a heading item with its versions (Lesser, Greater...) listed inside."""
    sf = source.startswith("sf-")
    md = s["markdown"]
    # Starfinder items point at the action they give; put that action's text in place.
    def inline(m):
        a = actions.get(m.group(1))
        return "" if not a else f"\n**{a['name']}** " + (f'<actions string="{a["actions"]}" /> ' if a.get("actions") else "") + re.sub(r"\n+", "\n", a["markdown"].split("\n---\n", 1)[-1])
    md = re.sub(r'<document [^>]*id="([^"]+)"[^>]*/>', inline, md)
    parts = re.split(r'(<title\s+level="2"\s+right="[^"]*"[^>]*>.*?</title>)', md, flags=re.S)
    top = re.sub(r'<title\s+level="1".*?</title>|<traits>.*?</traits>', "", parts[0], flags=re.S)
    return {
        "id": "lib-" + source + "-" + re.sub(r"[^a-z0-9]+", "-", s["url"].lower()).strip("-"),
        "name": s["name"], "url": (SF_SITE if sf else "") + s["url"], "source": source, "level": s.get("level") or 0,
        "rarity": s.get("rarity") or "common",
        "traits": [t for t in s.get("trait_raw") or [] if t.lower() != (s.get("rarity") or "")],
        "text": text(drop_labels(top, "Source", "Price", "Bulk")),
    }, parts


def feat(s, source):
    """An archetype feat, in the same shape as the feats in rules/all.ts."""
    sf = source.startswith("sf-")
    number = re.search(r"/(\d+)-[^/]*$" if sf else r"ID=(\d+)", s["url"]).group(1)
    return {
        "id": f"{'sf-' if sf else ''}{A.slug(s['name'])}-{number}", "name": s["name"], "level": s["level"],
        "traits": [t for t in s.get("trait", []) if t not in ("Uncommon", "Rare")], "rarity": s["rarity"], "actions": s.get("actions") or "",
        "prerequisites": A.clean(s.get("prerequisite") or ""), "trigger": A.clean(s.get("trigger") or ""), "requirements": A.clean(s.get("requirement") or ""),
        "frequency": A.clean(s.get("frequency") or ""), "text": html.unescape(A.feat_body(s["markdown"])),
        "multiple": bool(re.search(r"(select|take) this feat (more than once|multiple times|up to|a second time)", s["markdown"])), "url": (SF_SITE if sf else "") + s["url"], "source": source,
    }


def archetypes(index, books, app_feats):
    """Each archetype with its feats: (feat link, level it is taken at). Feats from books the app doesn't have are left out."""
    found, new = [], {}
    names = {b[1]: b[2] for b in books}
    pages = [(s, b[2]) for b in books for s in search(*b[:2], b[3], "archetype")]
    ids = sorted({i for s, _ in pages for i in re.findall(r'<document[^>]*id="([^"]+)"', s["markdown"])})
    feats = {s["id"]: s for s in fetch(index, {"ids": {"values": ids}})}
    for s, source in pages:
        sf = source.startswith("sf-")
        list_ = []
        for i in re.findall(r'<document[^>]*id="([^"]+)"', s["markdown"]):
            f = feats.get(i)
            book = next((names[b] for b in names if f and b in f["source"]), None)
            if not book or f["category"] != "feat" or f.get("exclude_from_search"):  # another book, or an older printing listed beside the newer one
                continue
            link = (SF_SITE if sf else "") + f["url"]
            if link not in app_feats:
                new[link] = feat(f, book)
            # Feats borrowed from a class say which level this archetype gives them at: "[Archer](...) (Level 4)".
            level = re.search(r"\[" + re.escape(s["name"]) + r"\]\([^)]*\)\s*\(Level (\d+)\)", f["markdown"])
            list_.append({"url": link, "level": int(level.group(1)) if level else f["level"]})
        e, _ = entry(s, source, {})
        top = re.sub(r'<title\s+level="1".*?</title>|<traits>.*?</traits>|<document[^>]*/>', "", s["markdown"], flags=re.S)
        top = re.sub(r'<title level="3">Additional Feats</title>.*?\(/[^)]*\)\.?', "", top, flags=re.S)
        e.update({"text": text(drop_labels(top, "Source")), "multiclass": s.get("archetype_category") == ["Multiclass"],  # not the ones for a single class (Avenger, Spellshot...)
                  "prerequisites": A.clean(s.get("prerequisite") or ""), "feats": sorted(list_, key=lambda x: x["level"])})
        found.append(e)
    return found, list(new.values())


def ammo_sizes(table_text, money):
    """The rows of a "| Battery, tactical | 2 | 20 credits | 20 | — " table as versions of the item."""
    versions = []
    for row in table_text.split("\n")[1:]:
        name, level, price, magazine, bulk = [c.strip() for c in row.lstrip("| ").split(" | ")]
        kind, _, size = name.partition(", ")
        versions.append({"name": f"{kind} ({size.title()})" if size else name, "level": int(level), "price": int(price.split(" ")[0]) * money,
                         "bulk": 0.1 if bulk == "L" else 0, **({"text": f"Holds {magazine} charges."} if magazine.isdigit() else {})})
    return {"text": "", **({"versions": versions} if len(versions) > 1 else {"price": versions[0]["price"]})}


ANIMALS = "/Rules.aspx?ID=2219"


def animals():
    """The animals for sale, from the table on their rules page. Each kind (Bird, Dog...) is an item with its animals as versions."""
    md = fetch("aon", {"term": {"url": ANIMALS}})[0]["markdown"]
    intro = text(md.split("pg. 295", 1)[1].split("## Animals", 1)[0])
    coin = {"cp": 1, "sp": 10, "gp": 100}
    out = []
    for row in re.findall(r"<tr>(.*?)</tr>", md, re.S)[1:]:
        kind = re.search(r"<th[^>]*>(.*?)</th>", row)
        cells = [A.clean(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]
        if len(cells) != 3:
            continue
        if kind:
            out.append({"id": f"lib-animal-{A.slug(kind.group(1))}", "name": kind.group(1), "url": ANIMALS, "source": "player-core", "level": 0, "rarity": "common",
                        "traits": ["Animal"], "text": intro, "section": "Animals", "price": 0, "bulk": 0, "versions": []})
        price, unit, level = re.match(r"(\d+) (\w+)(?: \(level (\d+)\))?", cells[2]).groups()
        out[-1]["versions"].append({"name": cells[0].title(), "level": int(level or 0), "price": int(price) * coin[unit], "bulk": 0,
                                    "text": f"Renting one costs {cells[1]}, and might need a deposit equal to the purchase price."})
    return out


def first(x):
    return (x[0] if x else None) if isinstance(x, list) else x


def main():
    app_feats = set()
    for path in FEAT_FILES:
        with open(path, encoding="utf-8") as f:
            app_feats |= set(re.findall(r'"url": "([^"]+)"', f.read()))
    arch, arch_feats = [], []
    for index in ("aon", "aonsf"):
        a, f = archetypes(index, [b for b in BOOKS if b[0] == index], app_feats)
        arch += a
        arch_feats += f
    skills, conditions = {}, []
    with open("src/rules/deities-data.ts", encoding="utf-8") as f:
        gods = set(re.findall(r'"name": "([^"]+)"', f.read()))
    sf_book = BOOKS[2]
    more_domains = [{"name": s["name"], "summary": A.clean(s.get("summary") or ""), "spell": first(s.get("domain_spell")), "advanced": first(s.get("advanced_domain_spell")),
                     "url": SF_SITE + s["url"]} for s in search(sf_book[0], sf_book[1], [], "domain")]
    faiths = [entry(s, sf_book[2], {})[0] for s in search(sf_book[0], sf_book[1], [], "deity") if s["name"] not in gods]
    shop = set()
    for path in SHOP_FILES:
        with open(path, encoding="utf-8") as f:
            shop |= set(re.findall(r'"url": "([^"]+)"', f.read()))
    items, sections, rituals, lore = [], {}, [], {}
    for index, book, source, skip in [*BOOKS, GM_CORE]:
        sf = source.startswith("sf-")
        money = 10 if sf else 1  # the app counts 1 credit as 10 copper pieces
        actions = {a["id"]: a for a in search(index, book, skip, "action")}
        by_url = {}
        for s in search(index, book, skip, "equipment"):
            if not s.get("exclude_from_search"):  # an older printing: the newer one has its own page
                by_url.setdefault(s["url"], []).append(s)
        printed = {}  # some items have two pages, for two printings: the newest has the highest number
        for url, group in by_url.items():
            head = next((s for s in group if not s.get("item_parent_id")), group[0])
            section = head.get("item_subcategory") if head.get("item_category") in SPLIT_SECTIONS else head.get("item_category")
            link = (SF_SITE if sf else "") + url
            if link in shop:
                if section != "Adventuring Gear":
                    sections[link] = section
                continue
            title = re.search(r'<title\s+level="1"[^>]*>\s*\[?(.*?)(?:\]\([^)]*\))?\s*</title>', head["markdown"], re.S)
            e, parts = entry(head, source, actions)
            e["name"] = A.clean(title.group(1)) if title else head["name"]
            if link == "/Equipment.aspx?ID=407":  # GM Core has the page called just Aeon Stone
                e["name"] = "Aeon Stone (Elemental Planes)"
            children = {c["name"]: c for c in group if c.get("item_parent_id")}
            if len(parts) > 1 and head.get("price") and "**Price**" not in "".join(parts[1:]):  # headings inside one item, not versions of it
                e["text"] += "\n" + text(drop_labels(re.sub(r"<traits>.*?</traits>", "", "".join(parts[1:]), flags=re.S), "Source", "Price", "Bulk", "Hands"))
                parts = parts[:1]
            versions = []
            for t, block in zip(parts[1::2], parts[2::2]):
                name = A.clean(t)
                if link == "/Equipment.aspx?ID=407" and "Western Star" in name:  # on GM Core's page too
                    continue
                c = children.get(name, {})
                raw = re.search(r"\*\*Price\*\*\s*([^\n]+)", block)
                level = re.search(r'right="Item (\d+)', t)
                versions.append({"name": name, "level": c.get("level") or (int(level.group(1)) if level else e["level"]),
                                 "price": (c.get("price") or 0) * money, "bulk": c.get("bulk") or 0,
                                 "priceNote": A.clean(raw.group(1)) if raw and "(" in raw.group(1) else "",
                                 "text": text(drop_labels(re.sub(r"<traits>.*?</traits>", "", block, flags=re.S), "Source", "Price", "Bulk", "Hands"))})
            e.update({"section": section or "Other", "price": (head.get("price") or 0) * money, "bulk": head.get("bulk") or 0})
            if versions:
                e["versions"] = [{k: v for k, v in x.items() if v or k in ("level", "price", "bulk")} for x in versions]
                e["level"] = min(x["level"] for x in versions)
            if e["text"] or versions or e["price"]:
                other = printed.get(e["name"]) if source in ONE_PAGE else None
                number = lambda x: int(re.search(r"ID=(\d+)", x["url"]).group(1))  # noqa: E731
                if other and number(other) > number(e):
                    continue
                if other:
                    items.remove(other)
                printed[e["name"]] = e
                items.append(e)
        if sf:  # batteries, chem tanks and projectiles: one page each, with a table of sizes and prices
            for s in search(index, book, skip, "ammunition"):
                e, _ = entry(s, source, actions)
                items.append({**e, "section": "Ammunition", "price": 0, "bulk": 0, **ammo_sizes(e["text"], money)})
        if source == "gm-core":
            continue
        if source == "player-core":
            items.extend(animals())
        for s in search(index, book, skip, "ritual"):
            e, _ = entry(s, source, actions)
            e["text"] = text(drop_labels(re.sub(r'<title\s+level="1".*?</title>|<traits>.*?</traits>', "", s["markdown"], flags=re.S), "Source"))
            e["summary"] = A.clean(s.get("summary") or "")
            rituals.append(e)
        for s in search(index, book, skip, "skill"):
            md = s["markdown"].split("pg. ", 1)[1].split("\n", 1)[1]
            md = re.split(r'<title level="2">(?:Item Bonuses|Related Feats)', md)[0]
            # The Starfinder pages give the Recall Knowledge topics twice; keep the second list.
            md = re.sub(r"<br\s*/?>\s*Even if you're untrained.*?(?=<title|$)", "", md, flags=re.S) if "General Actions</title>" in md else md
            skills[("sf-" if sf else "") + s["name"]] = {"text": text(re.sub(r"<document[^>]*/>", "", md).replace("\n- ", "\n• ")),
                                                         "url": (SF_SITE if sf else "") + s["url"], "attribute": (s.get("attribute") or [""])[0]}
        for s in search(index, book, skip, "condition"):
            e, _ = entry(s, source, {})
            conditions.append(e)
        for s in search(index, book, skip, "ancestry"):
            md = s["markdown"].split("pg. ", 1)[1].split("\n", 1)[1].replace("Alignment and Religion", "Beliefs")
            story, _, rules = md.partition(f'{s["name"]} Mechanics</title>')
            story = re.sub(r"<title[^>]*>[^<]*$", "", story)
            # The numbers (Hit Points, Speed...) are shown from the app's own data; keep the special abilities.
            bits = re.split(r'(<title level="3"[^>]*>.*?</title>)', rules, flags=re.S)
            special = "".join(t + b for t, b in zip(bits[1::2], bits[2::2])
                              if A.clean(t) not in ("Hit Points", "Size", "Speed", "Attribute Boosts", "Attribute Flaws", "Attribute Flaw", "Attribute Boost"))
            special = re.sub(r"(?<=## Languages\n)((?:(?!Additional |##).+\n)+)", lambda m: ", ".join(m.group(1).split("\n")).strip(", ") + ".\n", text(special))
            lore[("sf-" if sf else "") + A.slug(s["name"])] = {"story": text(story), "special": special, "url": (SF_SITE if sf else "") + s["url"]}
    also = sorted({s["url"] for s in search("aon", "GM Core", [], "equipment") if "Player Core 2" in s["source"] and not s.get("exclude_from_search")})
    print(len(items), "items,", len(sections), "gear sections,", len(rituals), "rituals,", len(lore), "ancestries,", len(arch), "archetypes with", len(arch_feats), "new feats,", len(skills), "skills,", len(conditions), "conditions", file=sys.stderr)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// GENERATED by scripts/import_library.py from Archives of Nethys (Pathfinder Player Core, Player Core 2, GM Core,\n"
                "// Howl of the Wild, Treasure Vault, War of Immortals, Battlecry!, Rage of Elements, Dark Archive and Guns & Gears, and Starfinder Player Core). Text is used under the ORC License. Do not edit by hand.\n"
                "import type { DomainDef } from './deities';\nimport type { Archetype, LibraryEntry, LibraryItem } from './library';\nimport type { FeatDef } from './types';\n\n")
        for name, kind, value in [("libraryItems", "LibraryItem[]", items), ("gearSections", "Record<string, string>", sections), ("alsoInGmCore", "string[]", also),
                                  ("rituals", "(LibraryEntry & { summary: string })[]", rituals),
                                  ("ancestryLore", "Record<string, { story: string; special: string; url: string }>", lore),
                                  ("archetypes", "Archetype[]", arch), ("archetypeFeats", "FeatDef[]", arch_feats),
                                  ("skillText", "Record<string, { text: string; url: string; attribute: string }>", skills),
                                  ("conditions", "LibraryEntry[]", conditions), ("moreDomains", "DomainDef[]", more_domains), ("faiths", "LibraryEntry[]", faiths)]:
            f.write(f"export const {name}: {kind} = {json.dumps(value, ensure_ascii=False, indent=0)};\n")


if __name__ == "__main__":
    main()
