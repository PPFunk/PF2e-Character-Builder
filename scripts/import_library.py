"""Download the parts of the core books that only the Player Tools library shows.

Run from the project folder, after import_aon.py and import_sf.py:  python3 scripts/import_library.py
Writes src/rules/library-data.ts:
  libraryItems     equipment the character builder's shop doesn't sell (potions, staves, augmentations, services...)
  gearSections     which section of the book the shop's gear belongs to, by link
  rituals          the rituals at the end of the spells chapter
  ancestryLore     each ancestry's full write-up
"""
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
         ("aonsf", "Player Core", "sf-player-core", [])]
SHOP_FILES = ["src/rules/pf2e-items.ts", "src/rules/pf2e-pc2-items.ts", "src/rules/sf2e-items.ts"]


def search(index, book, skip, category):
    body = {"size": 3000, "query": {"bool": {
        "must": [{"term": {"category": category}}, {"term": {"source.keyword": book}}],
        "must_not": [{"term": {"source.keyword": b}} for b in skip],
    }}}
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
    md = re.sub(r"<[^>]+>", " ", md).replace("_", "")
    lines = [re.sub(r" ([.,;)])", r"\1", " ".join(line.split())) for line in md.split("\n")]
    return "\n".join(line for line in lines if line and line not in ("---", "•", "##"))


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


def main():
    shop = set()
    for path in SHOP_FILES:
        with open(path, encoding="utf-8") as f:
            shop |= set(re.findall(r'"url": "([^"]+)"', f.read()))
    items, sections, rituals, lore = [], {}, [], {}
    for index, book, source, skip in BOOKS:
        sf = source.startswith("sf-")
        money = 10 if sf else 1  # the app counts 1 credit as 10 copper pieces
        actions = {a["id"]: a for a in search(index, book, skip, "action")}
        by_url = {}
        for s in search(index, book, skip, "equipment"):
            by_url.setdefault(s["url"], []).append(s)
        for url, group in by_url.items():
            head = next((s for s in group if not s.get("item_parent_id")), group[0])
            section = head.get("item_subcategory") if head.get("item_category") in ("Alchemical Items", "Consumables", "Upgrades") else head.get("item_category")
            link = (SF_SITE if sf else "") + url
            if link in shop:
                if section != "Adventuring Gear":
                    sections[link] = section
                continue
            title = re.search(r'<title\s+level="1"[^>]*>\s*\[?(.*?)(?:\]\([^)]*\))?\s*</title>', head["markdown"], re.S)
            e, parts = entry(head, source, actions)
            e["name"] = A.clean(title.group(1)) if title else head["name"]
            children = {c["name"]: c for c in group if c.get("item_parent_id")}
            versions = []
            for t, block in zip(parts[1::2], parts[2::2]):
                name = A.clean(t)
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
                items.append(e)
        if sf:  # batteries, chem tanks and projectiles: one page each, with a table of sizes and prices
            for s in search(index, book, skip, "ammunition"):
                e, _ = entry(s, source, actions)
                items.append({**e, "section": "Ammunition", "price": 0, "bulk": 0})
        for s in search(index, book, skip, "ritual"):
            e, _ = entry(s, source, actions)
            e["text"] = text(drop_labels(re.sub(r'<title\s+level="1".*?</title>|<traits>.*?</traits>', "", s["markdown"], flags=re.S), "Source"))
            e["summary"] = A.clean(s.get("summary") or "")
            rituals.append(e)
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
    print(len(items), "items,", len(sections), "gear sections,", len(rituals), "rituals,", len(lore), "ancestries", file=sys.stderr)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// GENERATED by scripts/import_library.py from Archives of Nethys (Pathfinder Player Core and Player Core 2,\n"
                "// Starfinder Player Core). Text is used under the ORC License. Do not edit by hand.\n"
                "import type { LibraryEntry, LibraryItem } from './library';\n\n")
        for name, kind, value in [("libraryItems", "LibraryItem[]", items), ("gearSections", "Record<string, string>", sections),
                                  ("rituals", "(LibraryEntry & { summary: string })[]", rituals),
                                  ("ancestryLore", "Record<string, { story: string; special: string; url: string }>", lore)]:
            f.write(f"export const {name}: {kind} = {json.dumps(value, ensure_ascii=False, indent=0)};\n")


if __name__ == "__main__":
    main()
