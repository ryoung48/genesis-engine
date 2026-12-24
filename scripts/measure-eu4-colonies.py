import importlib.util
import json
import os
import sys

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPTS_DIR)
from eu4_date import eu4_date_to_days  # noqa: E402

_spec = importlib.util.spec_from_file_location("size_rows", os.path.join(SCRIPTS_DIR, "measure-eu4-size-rows.py"))
size_rows = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(size_rows)
distributions = size_rows.distributions

EARTH_DATA = os.path.join(distributions.ROOT, "public", "earth-data")
HERITAGES_PATH = os.path.join(distributions.REFERENCE_DIR, "heritages.json")
DATES = [
    "1492.1.1",
    "1600.1.1",
    "1701.9.1",
    "1836.1.1",
    "1876.1.1",
    "1914.7.28",
    "1939.1.1",
    "1975.1.1",
    "2025.1.1",
]
BEFORE_COLONIES = eu4_date_to_days("1402.1.1")
COLONY_PREFIX = "co_"
COMPANY_TAGS = {"EIC", "VOC"}
COLONIZER_HERITAGES = {"iberian", "british", "french", "germanic", "latin", "scandinavian", "gaelic", "celtic"}


def is_colony(tag):
    return tag is not None and (tag.startswith(COLONY_PREFIX) or tag in COMPANY_TAGS)


def is_new_world(seed):
    return seed["lon"] < -30 or (seed["lon"] > 110 and seed["lat"] < -10)


def changes(province, kind, key):
    found = [(e["date"], e["payload"][key]) for e in province.get("events", []) if e["kind"] == kind]
    return sorted(found, key=lambda change: change[0])


def value_at(timeline, date):
    value = None
    for changed, now in timeline:
        if changed > date:
            break
        value = now
    return value


def percent(part, whole):
    return round(100 * part / whole, 1) if whole else None


def capital_at(nation, date):
    base = (nation.get("base") or {}).get("capital")
    moved = value_at(changes(nation, "capitalChange", "provinceId"), date)
    return str(moved or base)


def measure(provinces, nations, date):
    owners = distributions.province_owners_at({p: row["province"] for p, row in provinces.items()}, date)
    owners = {p: tag for p, tag in owners.items() if tag not in size_rows.NON_STATES}
    once = {p for p in owners if any(changed <= date and is_colony(tag) for changed, tag in provinces[p]["owners"])}
    held = {}
    for p, tag in owners.items():
        held[tag] = held.get(tag, 0) + provinces[p]["km2"]
    former = {tag for tag in held if not is_colony(tag) and capital_at(nations.get(tag, {}), date) in once}
    settled = {
        p
        for p in owners
        if provinces[p]["heritage"](date) in COLONIZER_HERITAGES
        and provinces[p]["heritage"](BEFORE_COLONIES) not in COLONIZER_HERITAGES
    }

    def land(chosen):
        return sum(provinces[p]["km2"] for p in chosen)

    state = land(owners)
    live_land = {p for p, tag in owners.items() if is_colony(tag)}
    former_land = {p for p, tag in owners.items() if tag in former}
    return {
        "stateMkm2": round(state / 1e6, 1),
        "colonies": percent(land(live_land), state),
        "onceColony": percent(land(once), state),
        "formerColonyRealms": percent(land(former_land), state),
        "formerOldWorld": percent(land({p for p in former_land if not provinces[p]["newWorld"]}), land(former_land)),
        "settlerCulture": percent(land(settled), state),
        "settlerCultureInColonies": percent(land(settled & live_land), land(live_land)),
        "settlerCultureInFormerRealms": percent(land(settled & former_land), land(former_land)),
        "largestFormer": sorted(former, key=lambda tag: -held[tag])[:12],
    }


def main():
    with open(size_rows.POPULATION_PATH, encoding="utf8") as f:
        population = json.load(f)
    with open(os.path.join(EARTH_DATA, "eu4-provinces-seeds.json"), encoding="utf8") as f:
        seeds = {str(seed["id"]): seed for seed in json.load(f)}
    with open(HERITAGES_PATH, encoding="utf8") as f:
        heritage_of = {c["id"]: heritage["id"] for heritage in json.load(f) for c in heritage["cultures"]}
    areas = {str(i): km2 for i, km2 in zip(population["rawProvinceIds"], population["provinceAreasKm2"])}
    provinces = {}
    for p, province in distributions.load("provinces.json").items():
        if p not in areas or (province.get("base") or {}).get("wasteland"):
            continue
        cultures = changes(province, "culture", "cultureId")
        provinces[p] = {
            "province": province,
            "km2": areas[p],
            "newWorld": is_new_world(seeds[p]),
            "owners": changes(province, "owner", "tag"),
            "heritage": lambda date, cultures=cultures: heritage_of.get(value_at(cultures, date)),
        }
    nations = distributions.load("nations.json")
    for date in DATES:
        print(date, json.dumps(measure(provinces, nations, eu4_date_to_days(date))))


if __name__ == "__main__":
    main()
