"""Check the Garden's card about the flower (flower_info.py, web/garden/info_card.js).

    python checks/check_info.py

1. Every flower has all its rows, each a few words; a row may be missing only where no source was found.
2. A cold given as a USDA zone reads as the right temperature.
3. Every flower has its sources in research/flower-facts.md.
4. Both tabs' texts lie in one cell of a grid, and the one not chosen is unseen but keeps its place: the card can't change its size with the tab.
5. The page has the card, and only one function writes a flower's text.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import catalog  # noqa: E402
from flower_info import BASIC_ROWS, CARE_ROWS, INFO, TABS, cold_text, info_data, rows_of  # noqa: E402

LONGEST = 80         # characters in a row; "Did you know" is a sentence or two
LONGEST_FACT = 125
MAY_MISS = {"Also called": None, "Feeding": {"brunia", "ranunculus"}}   # None: any flower (many have no other name)

ok = True


def expect(cond, what, bad=()):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what + ("" if cond else f": {list(bad)[:6]}"))


def read(*path):
    with open(os.path.join(ROOT, *path), encoding="utf-8") as f:
        return f.read()


types = [f.type for f in catalog.FLOWERS]
print("1. The rows")
expect(sorted(INFO) == sorted(types), f"all {len(types)} flowers have a card, and nothing else", set(INFO) ^ set(types))
rows = {t: dict(zip(BASIC_ROWS + CARE_ROWS, sum(rows_of(t), []))) for t in types}
shape = [t for t in types if [len(part) for part in rows_of(t)] != [len(BASIC_ROWS), len(CARE_ROWS)]]
expect(not shape, "each has a text for every row of both tabs", shape)
missing = [(t, row) for t in types for row, text in rows[t].items()
           if not text and row != "Soil" and not (row in MAY_MISS and (MAY_MISS[row] is None or t in MAY_MISS[row]))]
expect(not missing, "no row is missing but those no source was found for", missing)
long = [(t, row, len(text)) for t in types for row, text in rows[t].items() if len(text) > (LONGEST_FACT if row == "Did you know" else LONGEST)]
expect(not long, f"no row is longer than {LONGEST} characters ({LONGEST_FACT} for Did you know)", long)
odd = [(t, row) for t in types for row, text in rows[t].items() if text != text.strip() or "  " in text or (row != "Did you know" and text.endswith("."))]
expect(not odd, "no stray spaces or full stops", odd)

print("2. The cold")
expect(cold_text(3) == "To about −40 °C / −40 °F (USDA zone 3)" and cold_text(7) == "To about −18 °C / 0 °F (USDA zone 7)", "zones 3 and 7 read as −40 °C and −18 °C",
       [cold_text(3), cold_text(7)])
zones = [(t, INFO[t][1][3]) for t in types if not isinstance(INFO[t][1][3], str) and not 3 <= INFO[t][1][3] <= 8]
expect(not zones, "the zones given are 3 to 8, all with frost", zones)

print("3. The sources")
notes = {m[1].lower(): m[2] for m in re.finditer(r"^### (.+?)\n(.*?)(?=^### |^## |\Z)", read("research", "flower-facts.md"), re.S | re.M)}
bare = [f.title for f in catalog.FLOWERS if not re.search(r"^- Card: \[.+?\]\(https://", notes.get(f.title.lower(), ""), re.M)]
expect(not bare, "every flower's card has its sources in research/flower-facts.md", bare)

print("4. One size for both tabs")
css, js = read("web", "garden", "garden.css"), read("web", "garden", "info_card.js")
panel = re.search(r"#infoBody dl\{([^}]*)\}", css)[1]
expect("#infoBody{display:grid" in css and "grid-area:1/1" in panel and "visibility:hidden" in panel and "display:none" not in panel, "the texts share a cell, and the unseen one keeps its place")
expect(not re.search(r"panel\.(hidden|style)", js), "the page never takes one of them away")
card = re.search(r"#infoCard\{([^}]*)\}", css)[1]
expect("pointer-events:auto" in card, "the card takes clicks (the rest of that side lets them through to the flower)")

print("5. The page")
page = read("Flower Garden.html")
expect('id="infoCard"' in page and "/*@INFO@*/" not in page and all(f'"{title}"' in page for _, title in TABS), "it has the card, its two tabs and their data")
expect(info_data()["rows"][1][info_data()["soilRow"]] == "Soil", "the page fills in the row of the soil")
writers = [name for name in sorted(os.listdir(os.path.join(ROOT, "web", "garden"))) if name.endswith(".js")
           for _ in re.findall(r"flower(?:Name|Description|Soil)\.textContent = (?!'Error)", read("web", "garden", name))]
expect(writers == ["chooser.js"] * 3, "one place writes the flower's name and lines", writers)

print("ALL PASS" if ok else "FAILED")
sys.exit(0 if ok else 1)
