import argparse
import json
import re
from collections import Counter
from pathlib import Path

DEFAULT_GAME_DIR = (
    r"C:\Program Files (x86)\Steam\steamapps\common\Crusader Kings III\game"
)
TYPES = ["Animistic", "Polytheistic", "Dualistic", "Monotheistic", "Non-theistic"]
DUALISTIC = {"dualism_religion", "zoroastrianism_religion"}
NON_THEISTIC = {
    "buddhism_religion",
    "jainism_religion",
    "taoism_religion",
    "confucianism_religion",
}
RENAMES = {
    "extinction_of_dharma": "waning_age",
    "bhakti": "patron_devotion",
    "consolamentum": "rite_of_perfection",
    "gnosticism": "flawed_creation",
    "adorcism": "spirit_possession",
    "religious_legal_pronouncements": "religious_law",
    "dharmic_pacifism": "pacifism",
}
SYNCRETISM = {
    "christian_syncretism",
    "islamic_syncretism",
    "jewish_syncretism",
    "eastern_syncretism",
    "unreformed_syncretism",
}
EXCLUDED = {"pentarchy"}
REAL_TRADITION = {"fp3_fedayeen", "pure_land", "no_mind", "takamin", "sinitic_syncretism"}
GENERIC = [
    "carnal_exaltation",
    "tax_nonbelievers",
    "hedonistic",
    "gruesome_festivals",
    "household_gods",
    "exaltation_of_pain",
    "pursuit_of_power",
    "ritual_cannibalism",
    "sacred_shadows",
    "polyamory",
    "cranial_trophies",
]
TOKEN = re.compile(r'"[^"]*"|[{}=]|[^\s{}=]+')


def tokens(text):
    return TOKEN.findall(re.sub(r"#[^\n]*", "", text))


def parse(toks, i=0):
    items = []
    while i < len(toks):
        tok = toks[i]
        if tok == "}":
            return items, i + 1
        if i + 1 < len(toks) and toks[i + 1] == "=":
            if i + 2 < len(toks) and toks[i + 2] == "{":
                value, i = parse(toks, i + 3)
                items.append((tok, value))
            else:
                items.append((tok, toks[i + 2] if i + 2 < len(toks) else ""))
                i += 3
        elif tok == "{":
            value, i = parse(toks, i + 1)
            items.append((None, value))
        else:
            items.append((None, tok))
            i += 1
    return items, i


def load(path):
    return parse(tokens(path.read_text(encoding="utf-8-sig", errors="replace")))[0]


def files(root, folder):
    return sorted((root / "common" / "religion" / folder).glob("*.txt"))


def blocks(root, folder):
    out = []
    for path in files(root, folder):
        for key, value in load(path):
            if key is not None and isinstance(value, list):
                out.append((key, path.name, value))
    return out


def values(items, key):
    return [value for k, value in items if k == key]


def first(items, key):
    found = values(items, key)
    return found[0] if found else None


def bare(items, key):
    return [
        value
        for block in values(items, key)
        if isinstance(block, list)
        for k, value in block
        if k is None and isinstance(value, str)
    ]


def faith_type(religion, doctrines):
    if religion in DUALISTIC:
        return 2
    if religion in NON_THEISTIC:
        return 4
    theism = [d for d in doctrines if d in ("doctrine_monotheist", "doctrine_polytheist")]
    if theism and theism[-1] == "doctrine_monotheist":
        return 3
    if any("unreformed" in doctrine for doctrine in doctrines):
        return 0
    return 1


def rite_tenets(rite):
    tenets = bare(rite, "tenets")
    for pair in values(rite, "tenet_selection_pair"):
        fallback = first(pair, "fallback_tenet") if isinstance(pair, list) else None
        if fallback:
            tenets.append(fallback)
    return tenets


def catalog_key(key):
    if key in SYNCRETISM:
        return "syncretism"
    return RENAMES.get(key, key)


def terms_in(items, found):
    for key, value in items:
        for term in (key, value):
            if isinstance(term, str) and re.match(r"(tenet|doctrine):", term):
                found.add(term)
        if isinstance(value, list):
            terms_in(value, found)


def can_pick_terms(items):
    found = set()
    for block in values(items, "can_pick"):
        if isinstance(block, list):
            terms_in(block, found)
    return sorted(found)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("game", nargs="?", default=DEFAULT_GAME_DIR)
    parser.add_argument("--out", default="stats/ck3/tenets.json")
    root = Path(parser.parse_args().game)
    out = Path(parser.parse_args().out)

    religions = {
        name: [d for d in values(items, "doctrine") if isinstance(d, str)]
        for name, _, items in blocks(root, "religion_types")
    }
    rites = {name: items for name, _, items in blocks(root, "rite_types")}
    rites_of_faith = {}
    for name, items in rites.items():
        faith = first(items, "faith")
        if faith and first(items, "create") != "no":
            rites_of_faith.setdefault(faith, []).append(name)

    type_faiths = Counter()
    tenets_per_faith = Counter()
    counts = {}
    used = set()
    unresolved = []
    for name, _, faith in blocks(root, "faith_types"):
        details = first(faith, "faith_details")
        religion = first(details if isinstance(details, list) else faith, "religion")
        rite_name = first(faith, "main_rite")
        if rite_name is None:
            named = rites_of_faith.get(name, [])
            rite_name = named[0] if len(named) == 1 else None
        rite = rites.get(rite_name)
        if rite is None or religion is None:
            unresolved.append(name)
            continue
        doctrines = religions.get(religion, []) + bare(rite, "doctrines") + bare(faith, "doctrines")
        kind = faith_type(religion, doctrines)
        raw = [tenet.removeprefix("tenet_") for tenet in rite_tenets(rite)]
        used.update(raw)
        type_faiths[kind] += 1
        tenets_per_faith[len(raw)] += 1
        for key in raw:
            if key not in EXCLUDED:
                counts.setdefault(catalog_key(key), [0] * 5)[kind] += 1

    tenet_blocks = {
        name.removeprefix("tenet_"): (file, items)
        for name, file, items in blocks(root, "tenet_types")
        if name.startswith("tenet_")
    }
    unused = sorted(set(tenet_blocks) - used)
    excluded_dlc = [
        key for key in unused if tenet_blocks[key][0] == "00_pam_tenets.txt" or key == "alexandrian_catechism"
    ]
    tied = [key for key in unused if key in REAL_TRADITION]
    remaining = [key for key in unused if key not in excluded_dlc and key not in tied]

    print(f"faiths {sum(type_faiths.values())} by type {[type_faiths[i] for i in range(5)]}")
    print(f"tenets per faith {dict(tenets_per_faith)}; unresolved faiths {unresolved}")
    print(f"slots {sum(sum(row) for row in counts.values())}; catalog rows {len(counts)}")
    syncretism = counts.get("syncretism", [0] * 5)
    print(f"syncretism {syncretism} = {sum(syncretism)} slots")
    print("\n| key | Anim | Poly | Dual | Mono | Non |")
    print("|---|---|---|---|---|---|")
    for key, row in sorted(counts.items(), key=lambda item: -sum(item[1])):
        print(f"| {key} | " + " | ".join(str(n) for n in row) + " |")
    print(
        f"\nunused tenets {len(unused)}: Christian DLC and alexandrian {len(excluded_dlc)}, "
        f"real-tradition {len(tied)}, remaining {len(remaining)}"
    )
    print(f"remaining equals DP1.2 list: {sorted(remaining) == sorted(GENERIC)} {remaining}")
    terms = {key: can_pick_terms(tenet_blocks[key][1]) for key in GENERIC}
    print("\ncan_pick tenet:/doctrine: terms of the DP1.2 tenets")
    for key, found in terms.items():
        print(f"  {key}: {found}")

    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        json.dumps(
            {
                "types": TYPES,
                "faithsByType": [type_faiths[i] for i in range(5)],
                "tenetsPerFaith": dict(tenets_per_faith),
                "counts": dict(sorted(counts.items())),
                "unused": unused,
                "genericCanPickTerms": terms,
            },
            indent=2,
        ),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
