#!/usr/bin/env python3
"""Build the optional Quran script bundles (رسم النص).

The app ships the generated JSON bundles in public/data/scripts/*.json; it does
not load SQL at runtime. This script can regenerate those bundles from local
Tanzil SQL source files (public/quran/scripts/*.sql) when they are present.

The default text stays in public/data/surah_*.json and is never touched here.
Each generated file public/data/scripts/<id>.json collects all 114 surahs in one
alternate script. The Bismillah that the SQL file repeats in front of the first
ayah of each surah (2-114 except 9) is removed from that ayah and stored once as
the heading, using the SQL file's own 1:1 text. No other word or letter changes.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

try:
    from .quran_text import normalize_quran_text
except ImportError:  # support direct execution: python tools/build_scripts.py
    from quran_text import normalize_quran_text

ROOT = Path(__file__).resolve().parents[1]
SQL_DIR = ROOT / "public" / "quran" / "scripts"
DATA_DIR = ROOT / "public" / "data"
OUT_DIR = DATA_DIR / "scripts"

ROW = re.compile(r"\((\d+),\s*(\d+),\s*(\d+),\s*'((?:[^'\\]|\\.|'')*)'\)")
# Every Arabic mark/sign, including the Quranic annotation range (U+06D6-U+06ED),
# tatweel and a stray BOM. Used only for comparison, never for stored text.
MARKS = re.compile("[\u0610-\u061a\u064b-\u065f\u0670\u0640\u06d6-\u06ed\u08d3-\u08ff\ufeff]")

SCRIPTS = [
    {"id": "simple-min", "sql": "quran-simple-min", "name": "المبسّط — حركات مختصرة"},
    {"id": "simple-plain", "sql": "quran-simple-plain", "name": "المبسّط — سكون ظاهر"},
    {"id": "uthmani", "sql": "quran-uthmani", "name": "الرسم العثماني"},
    {"id": "uthmani-min", "sql": "quran-uthmani-min", "name": "الرسم العثماني — حركات مختصرة"},
]


def fail(message: str) -> None:
    print(f"ERROR: {message}", file=sys.stderr)
    sys.exit(1)


def skeleton(text: str) -> str:
    """Letters only, with common alef forms unified, for orthographic comparison."""
    text = MARKS.sub("", text)
    for source in ("\u0671", "\u0623", "\u0625", "\u0622"):
        text = text.replace(source, "\u0627")
    return text


def load_sql(name: str) -> tuple[dict[tuple[int, int], str], list[int]]:
    path = SQL_DIR / f"{name}.sql"
    if not path.is_file():
        fail(f"missing SQL file: {path}")
    rows = ROW.findall(path.read_text(encoding="utf-8"))
    if len(rows) != 6236:
        fail(f"{path.name}: expected 6236 rows, found {len(rows)}")

    data: dict[tuple[int, int], str] = {}
    global_ids: list[int] = []
    # Tanzil SQL columns are (global ayah id, surah, ayah, text).
    for global_id, surah, ayah, text in rows:
        key = (int(surah), int(ayah))
        if key in data:
            fail(f"{path.name}: duplicate ayah {key[0]}:{key[1]}")
        data[key] = normalize_quran_text(text.replace("''", "'"))
        global_ids.append(int(global_id))
    return data, global_ids


def strip_basmala(
    data: dict[tuple[int, int], str], basmala: str
) -> tuple[dict[tuple[int, int], str], list[int]]:
    """Remove the repeated 4-word Bismillah prefix from the first ayah of 2-114 (except 9)."""
    stripped = dict(data)
    corrected: list[int] = []
    expected = skeleton(basmala)
    for surah in range(2, 115):
        if surah == 9:
            continue
        words = stripped[(surah, 1)].split(" ")
        if len(words) < 5:
            fail(f"surah {surah}: first ayah is too short to carry a Bismillah prefix")
        prefix = " ".join(words[:4])
        if skeleton(prefix) != expected:
            fail(f"surah {surah}: first four words do not match 1:1: {prefix!r}")
        if prefix != basmala:
            # Tanzil's quran-simple.sql and quran-uthmani.sql carry a stray shadda
            # on the first word of 95:1 and 97:1. The stored heading is always 1:1.
            corrected.append(surah)
        rest = " ".join(words[4:])
        if not rest:
            fail(f"surah {surah}: stripping the Bismillah leaves an empty first ayah")
        stripped[(surah, 1)] = rest
    return stripped, corrected


def validate_counts(data: dict[tuple[int, int], str], counts: list[int], name: str) -> None:
    keys = set(data)
    expected = {(surah, ayah) for surah, count in enumerate(counts, 1) for ayah in range(1, count + 1)}
    if keys != expected:
        missing = len(expected - keys)
        extra = len(keys - expected)
        fail(f"{name}: ayah/surah mismatch (missing {missing}, unexpected {extra})")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build the optional Quran script bundles")
    parser.add_argument(
        "--write",
        action="store_true",
        help="write public/data/scripts/*.json (without this flag only validation runs)",
    )
    args = parser.parse_args()

    meta = json.loads((DATA_DIR / "surahs.json").read_text(encoding="utf-8"))
    if len(meta) != 114:
        fail("public/data/surahs.json must contain 114 surahs")
    counts = [int(item["numberOfAyahs"]) for item in meta]
    if sum(counts) != 6236:
        fail("public/data/surahs.json does not describe 6236 ayahs")

    expected_global = list(range(1, 6237))
    loaded: dict[str, dict[tuple[int, int], str]] = {}
    for name in ["quran-simple", *[script["sql"] for script in SCRIPTS]]:
        data, global_ids = load_sql(name)
        validate_counts(data, counts, name)
        if global_ids != expected_global:
            fail(f"{name}: global ayah IDs are not sequential 1..6236")
        loaded[name] = data

    basmala = loaded["quran-simple"][(1, 1)]
    if len(basmala.split(" ")) != 4:
        fail("1:1 of quran-simple is not a four-word Bismillah")

    # The two minimal/plain simple variants must keep exactly the same letters as
    # quran-simple; the Uthmani variants are a different orthography by design.
    base_skeleton = {key: skeleton(text) for key, text in loaded["quran-simple"].items()}
    for name in ["quran-simple-min", "quran-simple-plain"]:
        diffs = [key for key, text in loaded[name].items() if skeleton(text) != base_skeleton[key]]
        if diffs:
            fail(f"{name}: letters differ from quran-simple in {len(diffs)} ayahs (first: {diffs[0]})")

    uthmani_diffs = sum(
        skeleton(text) != base_skeleton[key] for key, text in loaded["quran-uthmani"].items()
    )
    uthmani_pair_diffs = sum(
        skeleton(text) != skeleton(loaded["quran-uthmani-min"][key])
        for key, text in loaded["quran-uthmani"].items()
    )

    print(f"1:1 ({len(basmala)} chars): {basmala}")
    print(f"Uthmani vs simple letters differ in {uthmani_diffs} ayahs (expected: different orthography).")
    print(f"Uthmani vs uthmani-min letters differ in {uthmani_pair_diffs} ayahs (Tanzil variant differences).")

    outputs: list[tuple[dict, str]] = []
    for script in SCRIPTS:
        name = script["sql"]
        source = loaded[name]
        stripped, corrected = strip_basmala(source, source[(1, 1)])
        surahs = [
            [stripped[(surah, ayah)] for ayah in range(1, counts[surah - 1] + 1)]
            for surah in range(1, 115)
        ]
        total = sum(len(items) for items in surahs)
        if total != 6236:
            fail(f"{script['id']}: generated {total} ayahs instead of 6236")
        correction = f"; stray-shadda prefix replaced by 1:1 in surahs {', '.join(map(str, corrected))}" if corrected else ""
        print(f"{script['id']}: {total} ayahs, Bismillah heading {source[(1, 1)]!r}{correction}")
        outputs.append((
            {
                "id": script["id"],
                "name": script["name"],
                "source": f"{name}.sql",
                "bismillah": source[(1, 1)],
                "surahs": surahs,
            },
            script["id"],
        ))

    if not args.write:
        print("Validation passed. Rerun with --write to create public/data/scripts/*.json.")
        return

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for payload, script_id in outputs:
        path = OUT_DIR / f"{script_id}.json"
        path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
