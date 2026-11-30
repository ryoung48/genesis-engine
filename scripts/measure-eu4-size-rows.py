import importlib.util
import json
import math
import os
import sys

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPTS_DIR)
from eu4_date import eu4_date_to_days  # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "distributions", os.path.join(SCRIPTS_DIR, "measure-eu4-distributions.py")
)
distributions = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(distributions)

POPULATION_PATH = os.path.join(distributions.ROOT, "public", "earth-data", "earth-real-population-eu4.json")
DATES = ["2.1.1", "476.9.4", "867.1.1", "1066.9.15", "1500.1.1", "1600.1.1", "1701.9.1", "1914.7.28", "2025.1.1"]
NON_STATES = {"REB", "PIR", "NAT", "---"}
KM2_PER_PROVINCE = 10_000


def measure(owners, areas):
    nation_km2 = {}
    for province_id, tag in owners.items():
        nation_km2[tag] = nation_km2.get(tag, 0) + areas[province_id]
    sizes = [max(1, math.floor(km2 / KM2_PER_PROVINCE + 0.5)) for km2 in nation_km2.values()]
    counts = [0] * len(distributions.SIZE_BUCKETS)
    land = [0] * len(distributions.SIZE_BUCKETS)
    for size in sizes:
        bucket = next(
            index
            for index, (low, high) in enumerate(distributions.SIZE_BUCKETS)
            if size >= low and (high is None or size <= high)
        )
        counts[bucket] += 1
        land[bucket] += size
    return {
        "nations": len(sizes),
        "counts": counts,
        "countPercent": [round(100 * count / len(sizes), 4) for count in counts],
        "landPercent": [round(100 * mass / sum(sizes), 2) for mass in land],
        "means": [round(mass / count, 4) if count else None for mass, count in zip(land, counts)],
        "largestBucketUpper": round(2 * land[-1] / counts[-1] - 101) if counts[-1] else None,
    }


def main():
    provinces = distributions.load("provinces.json")
    with open(POPULATION_PATH, encoding="utf8") as f:
        population = json.load(f)
    areas = {str(i): km2 for i, km2 in zip(population["rawProvinceIds"], population["provinceAreasKm2"])}
    for date in DATES:
        owners = {
            province_id: tag
            for province_id, tag in distributions.province_owners_at(provinces, eu4_date_to_days(date)).items()
            if tag not in NON_STATES
            and province_id in areas
            and not (provinces[province_id].get("base") or {}).get("wasteland")
        }
        print(date, json.dumps(measure(owners, areas)))


if __name__ == "__main__":
    main()
