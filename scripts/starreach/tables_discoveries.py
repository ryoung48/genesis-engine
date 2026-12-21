from collections import Counter
import output
import renames
import source
import story_effects
import weights
import tables_archaeology
import tables_extreme_frontiers as frontiers
import triggers

TABLE = "discoveries"


def extract():
    with triggers.leaf_mode({"is_ai": lambda raw, op: triggers.literal(not triggers.truthy(raw))}, {}):
        return human_catalog()


def human_catalog():
    expansion = {row["key"]: row["gate"] for row in frontiers.category_rows()}
    categories = []
    for key, block in source.parse_many("common/anomalies"):
        d = source.named(source.pairs(block))
        if "level" not in d:
            continue
        ctx = {"table": TABLE, "row": key, "depth": 0, "seen": frozenset()}
        outcomes = []
        success = d["on_success"]
        for weight, b in success if isinstance(success, list) else [("1", success)]:
            f = source.named(source.pairs(b))
            event = (
                b if isinstance(b, str) else f.get("anomaly_event", f.get("ship_event"))
            )
            if not event:
                continue
            mods = [v for v in source.pairs(b) if v[0] == "modifier"]
            ops = story_effects.event_ops(event, ctx)
            outcomes.append(
                {
                    "id": event,
                    "once": f.get("max_once", "yes") == "yes",
                    "global": f.get("max_once_global") == "yes",
                    "weight": weights.compile_weight(mods, TABLE, float(weight), event),
                    "ops": ops,
                }
            )
        categories.append(
            {
                "id": renames.generic(key.removesuffix("_CAT").removesuffix("_cat")),
                "level": int(d["level"]),
                "gate": expansion.get(key, triggers.TRUE),
                "ai": d.get("should_ai_use") == "yes",
                "shared": d.get("should_ai_and_humans_use") == "yes",
                "once": d.get("max_once") == "yes",
                "global": d.get("max_once_global") == "yes",
                "nullChance": float(d.get("null_spawn_chance", 0)),
                "weight": weights.compile_weight(
                    d.get("spawn_chance", []), TABLE, 0, key
                ),
                "spawn": story_effects.compile_block(
                    d.get("on_spawn", []), TABLE, key, "planet"
                ),
                "outcomes": outcomes,
            }
        )
    for category in categories:
        for modifier in category["weight"]["modifiers"]:
            if modifier.get("factor") == "trigger:num_moons":
                del modifier["factor"]
                modifier["moons"] = True
    return {"categories": categories}


if __name__ == "__main__":
    data = extract()
    output.write_json("discoveries.json", data)
    output.write_json("archaeology.json", tables_archaeology.extract_archaeology())
    rows = data["categories"]
    print(
        len(rows),
        len(set(r["id"] for r in rows)),
        Counter(
            r["level"] for r in rows if r["weight"]["base"] or r["weight"]["modifiers"]
        ),
        sum(bool(o["ops"]) for r in rows for o in r["outcomes"]),
    )
