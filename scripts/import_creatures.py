"""Download creature summaries for the encounter builder from Archives of Nethys.

Run from the project folder:  python3 scripts/import_creatures.py
Writes src/rules/pf2e-creatures.ts (Pathfinder Monster Core and NPC Core) and src/rules/sf2e-creatures.ts (Starfinder Alien Core).
Each creature keeps a short summary (numbers a GM needs at a glance) and its full stat block as plain lines:
**Label** for bold labels, [[Single Action]] etc. for action symbols, "• " for list items, "## " for headings, "---" between sections.
"""
import json
import re
import urllib.request

BOOKS = [
    # (index, books, site, output file, licence line)
    ("aon", ["Monster Core", "NPC Core"], "https://2e.aonprd.com", "src/rules/pf2e-creatures.ts", "Pathfinder Monster Core and Pathfinder NPC Core"),
    ("aonsf", ["Alien Core"], "https://2e.aonsrd.com", "src/rules/sf2e-creatures.ts", "Starfinder Alien Core"),
]
SIZES = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"]
RARITIES = ["Uncommon", "Rare", "Unique"]


def search(index, book):
    body = {"size": 3000, "query": {"bool": {"filter": [{"term": {"category": "creature"}}, {"term": {"source.keyword": book}}]}}}
    req = urllib.request.Request(f"https://elasticsearch.aonprd.com/{index}/_search", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as r:
        return [h["_source"] for h in json.load(r)["hits"]["hits"]]


def as_list(v):
    if v is None:
        return []
    return v if isinstance(v, list) else [v]


def plain(md):
    """Markdown/links to plain text."""
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", md or "")
    s = re.sub(r"<[^>]+>", "", s)
    s = s.replace("_", "").replace("**", "")
    return re.sub(r"\s+", " ", s).strip()


def to_int(v):
    try:
        return int(str(v).strip())
    except (TypeError, ValueError):
        return None



# Links to these kinds of pages stay tappable in the app ({{text|address}}) and get a pop-up from the glossary.
KEEP = re.compile(r"^/(Spells|Traits|Weapons|Equipment|Armor|Shields|Actions|MonsterAbilities|Conditions|Skills|Rituals|Languages|Diseases|Deities"
                  r"|spells|traits|equipment|treasure|actions|conditions|skills|rituals|languages|afflictions|deities)\b")
LINKS = set()  # every kept address, filled while converting


def link(m):
    text, url = m.group(1), m.group(2)
    if KEEP.match(url) and text.strip():
        LINKS.add(url)
        return "{{" + text.replace("|", "/") + "|" + url + "}}"
    return text


def inline(s):
    s = re.sub(r'<actions string="([^"]+)"\s*/>', r' [[\1]] ', s)
    s = re.sub(r"\[([^\]]*)\]\(([^)\s]*)\)", link, s)          # links -> {{text|url}} or text
    s = re.sub(r"<[^>]+>", " ", s)                          # other tags
    s = re.sub(r"(?<![A-Za-z0-9])_([^_\n]+)_(?![A-Za-z0-9])", r"\1", s)  # _italic_
    return s

def paragraphs(md):
    """Blank-line separated paragraphs, each joined into one line."""
    out = []
    for p in re.split(r"\n\s*\n", md):
        # "- **1st** Spell, Spell" list items get their own lines.
        for i, item in enumerate(re.split(r"\n\s*- ", "\n" + p)):
            line = " ".join(inline(item).split())
            if line:
                out.append(("• " if i > 0 else "") + line)
    return out

def stat_block(md):
    md = md.replace("\r", "")
    md = re.sub(r"<document[^>]*/>", "", md)
    head, _, block = md.partition('<title level="2"')
    block = block.split("</title>", 1)[1] if "</title>" in block else block
    # Further <title> sections (e.g. variants) become headings.
    block = re.sub(r'<title[^>]*>(.*?)</title>', lambda m: f"\n\n## {inline(m.group(1)).strip()}\n\n", block, flags=re.S)
    block = re.sub(r"<traits>.*?</traits>", "", block, flags=re.S)
    block = re.sub(r"\*\*Source\*\*[^\n]*", "", block)
    # A <row> (Str..Cha, AC/saves) becomes one line joined with "; ".
    block = re.sub(r"<row[^>]*>(.*?)</row>", lambda m: "\n\n" + "; ".join(paragraphs(m.group(1))) + "\n\n", block, flags=re.S)
    lines = []
    head = re.sub(r"<title[^>]*>.*?</title>", "", head, flags=re.S)
    for l in paragraphs(head):
        lines.append(l)
    lines.append("---")
    for part in re.split(r"\n---\n", block):
        ps = paragraphs(part)
        if ps:
            lines.extend(ps)
            lines.append("---")
    while lines and lines[-1] == "---":
        lines.pop()
    lines = [l.replace(" ;", ";").replace(" ,", ",").replace("( ", "(").replace(" )", ")") for l in lines]
    return "\n".join(lines)


def creature(s, site):
    traits = as_list(s.get("trait_raw") or s.get("trait"))
    rarity = next((t for t in traits if t in RARITIES), "Common")
    size = next((t for t in as_list(s.get("size")) if t in SIZES), "")
    summary = plain(s.get("summary_markdown") or s.get("summary") or "")
    if len(summary) > 220:
        summary = summary[:217].rsplit(" ", 1)[0] + "..."
    return {
        "name": s["name"],
        "level": to_int(s.get("level")),
        "rarity": rarity.lower(),
        "size": size,
        "traits": [t for t in traits if t not in RARITIES and t not in SIZES],
        # Trait name -> address, for the trait chips' pop-ups.
        "traitLinks": {m.group(1): m.group(2) for m in re.finditer(r"\[([^\]]+)\]\(([^)]+)\)", s.get("trait_markdown") or "") if not LINKS.add(m.group(2))},
        "hp": to_int(s.get("hp")),
        "ac": to_int(s.get("ac")),
        "perception": to_int(s.get("perception")),
        "fort": to_int(s.get("fortitude_save")),
        "ref": to_int(s.get("reflex_save")),
        "will": to_int(s.get("will_save")),
        "speed": plain(s.get("speed_markdown") or s.get("speed_raw") or ""),
        "summary": summary,
        "url": site + s["url"],
        "block": stat_block(s.get("markdown", "")),
    }


def glossary(index, site):
    """Name, kind and a short text for every linked page, so the app can show a pop-up without going online."""
    urls = sorted(LINKS)
    out = {}
    for i in range(0, len(urls), 400):
        body = {"size": 1000, "_source": ["name", "category", "url", "markdown", "summary", "actions"], "query": {"terms": {"url": urls[i:i + 400]}}}
        req = urllib.request.Request(f"https://elasticsearch.aonprd.com/{index}/_search", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=90) as r:
            for h in json.load(r)["hits"]["hits"]:
                d = h["_source"]
                md = d.get("markdown") or ""
                md = re.sub(r"<title[^>]*>.*?</title>", "", md, flags=re.S)
                md = re.sub(r"<traits>.*?</traits>", "", md, flags=re.S)
                md = re.sub(r"\*\*Source\*\*[^\n]*", "", md)
                md = re.sub(r"<(aside|document)[^>]*>.*?</\1>", "", md, flags=re.S)
                md = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", md)
                lines = [l for l in (" ".join(re.sub(r"<actions string=\"([^\"]+)\"\s*/>", r" [[\1]] ", re.sub(r"<(?!actions)[^>]+>", " ", p)).split()) for p in re.split(r"\n\s*\n|\n(?=\*\*)|\n- ", md)) if l and l != "---"]
                text, n = [], 0
                for l in lines:
                    if n > 700:
                        text.append("…")
                        break
                    text.append(l)
                    n += len(l)
                out[d["url"]] = {"name": d["name"], "kind": d.get("category", ""), "text": "\n".join(text), "url": site + d["url"]}
                # What casting costs: "Two Actions", "Single Action to Three Actions", "10 minutes".
                if d.get("category") in ("spell", "ritual") and d.get("actions"):
                    out[d["url"]]["actions"] = d["actions"]
    return out


def main():
    for index, books, site, out, licence in BOOKS:
        LINKS.clear()
        rows, seen = [], set()
        for book in books:
            for s in search(index, book):
                if s["url"] not in seen:
                    seen.add(s["url"])
                    rows.append({**creature(s, site), "book": book})
        rows = [r for r in rows if r["level"] is not None]
        rows.sort(key=lambda r: (r["level"], r["name"]))
        with open(out, "w", encoding="utf-8") as f:
            f.write(f"// GENERATED by scripts/import_creatures.py from Archives of Nethys ({licence}).\n")
            f.write(f"// {licence} is used under the ORC License. Do not edit by hand.\n")
            f.write("import type { Creature, GlossaryEntry } from './creatures';\n\n")
            f.write("export const CREATURES: Creature[] = [\n")
            for r in rows:
                f.write(json.dumps(r, ensure_ascii=False) + ",\n")
            f.write("];\n\n")
            gl = glossary(index, site)
            f.write("/** Pop-up text for the traits, spells, items and abilities linked from the stat blocks, by address. */\n")
            f.write("export const GLOSSARY: Record<string, GlossaryEntry> = {\n")
            for k in sorted(gl):
                f.write(json.dumps(k) + ": " + json.dumps(gl[k], ensure_ascii=False) + ",\n")
            f.write("};\n")
        print(out, len(rows), "creatures,", len(gl), "of", len(LINKS), "linked pages")


if __name__ == "__main__":
    main()
