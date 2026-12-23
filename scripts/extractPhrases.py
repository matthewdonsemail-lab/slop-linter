"""Read the phrase rules back out of the Slop Sans font that slop-sans-extension ships.

The extension has no phrase list in its JavaScript: the list is compiled into the font's
`calt` feature. This decodes the dictionary lookup into data/phrases.json.

Usage: uv run --with fonttools --with brotli python scripts/extractPhrases.py SlopSans.woff2
"""
import json
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

font = TTFont(sys.argv[1])
gsub = font["GSUB"].table
chars = {}
for code, glyph in font.getBestCmap().items():
    if code < 128 or code == 0x2014:  # the font matches lower case ASCII and the em dash
        chars.setdefault(glyph, chr(code).lower())


def subtables(lookup):
    return [getattr(table, "ExtSubTable", table) for table in lookup.SubTable]


# The dictionary is the only lookup built from class rules (chaining context, format 2).
dictionary = [t for lookup in gsub.LookupList.Lookup for t in subtables(lookup)
              if t.LookupType == 6 and t.Format == 2]
assert dictionary, "no dictionary lookup in this font"

phrases = set()
for table in dictionary:
    letters = {}
    for glyph, code in table.InputClassDef.classDefs.items():
        if glyph in chars:
            letters.setdefault(code, set()).add(chars[glyph])
    for group in filter(None, table.ChainSubClassSet):
        first = table.ChainSubClassSet.index(group)
        for rule in group.ChainSubClassRule:
            if not rule.SubstLookupRecord:
                continue  # a word-boundary exception, not a phrase
            codes = [first, *rule.Input]
            assert all(len(letters[c]) == 1 for c in codes), codes
            phrases.add("".join(next(iter(letters[c])) for c in codes))

out = Path(__file__).parent.parent / "data" / "phrases.json"
out.write_text(json.dumps(sorted(phrases), indent=0, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
print(len(phrases), "phrases,", out.stat().st_size, "bytes")
