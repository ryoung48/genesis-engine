from __future__ import annotations

from typing import Any

import clausewitz as cw
import output
import renames
import report
import source
import triggers
import weights

TABLE = "terraform"
FILES = ("00_basic_terraform_links", "01_advanced_terraform_links")
SPECIAL_FILE = "02_special_terraform_links"
FLAGGED_TARGETS = {"pc_gaia": "the previously_terraformed_planet modifier, which only a Cosmic Storms system carries (excluded DLC)"}
UNMODELLED_CLASSES = {"pc_nanotech": "pc_nanotech is a Machine Age nanotech tradition world with no planet class row"}
TECH_KEYS = ("has_technology",)
HOOK_ORIGINS = {
    "origin_evolutionary_predators": "evolutionary predators origin link (Biogenesis, M36)",
    "origin_fallen_empire_hive": "link for the fallen empire hive origin, an actor empire that never terraforms",
}
IGNORED_POTENTIALS = ("should_show_standard_terraforming",)


def link_costs(block: Any) -> dict[str, float]:
    resources = source.named(block).get("resources", [])
    costs: dict[str, float] = {}
    for key, value in source.pairs(resources):
        if key == "inline_script":
            fields = source.named(value)
            return {"energy": source.scalar(fields["ENERGY_COST"])}
        if key == "cost" and isinstance(value, list):
            for resource, amount in source.pairs(value):
                ours = renames.resource(resource)
                if ours is None:
                    raise SystemExit(f"terraform link cost names {resource}")
                costs[ours] = source.scalar(amount)
    if not costs:
        raise SystemExit("terraform link without a cost")
    return costs


INHABITED_TECH = "tech_ecological_adaptation"  # M50: technology/00_soc_tech.txt:2081 feature flag terraform_inhabited, needed only on a planet with a colony


def link_techs(block: Any) -> list[str]:
    condition = source.named(source.named(block).get("condition", []))
    tech = condition.get("has_technology")
    return [renames.generic(tech.strip('"'))] if isinstance(tech, str) else []


def scoped(value: Any) -> Any:
    if not isinstance(value, list) or all(isinstance(item, str) for item in value):
        return value
    entries = []
    for item in value:
        key, child = item
        if key == "from" and isinstance(child, list):
            entries.append(cw.Entry("AND", scoped(child), cw.op_of(item)))
        elif key == "is_owned_by":
            entries.append(cw.Entry("always", "yes", cw.op_of(item)))
        else:
            entries.append(cw.Entry(key, scoped(child), cw.op_of(item)))
    return entries


def link_condition(block: Any) -> list[Any]:
    fields = source.named(block)
    entries = [item for item in fields.get("potential", []) if item[0] not in IGNORED_POTENTIALS]
    entries += [item for item in fields.get("condition", []) if item[0] not in TECH_KEYS]
    return triggers.without_absent_flags(scoped(entries))


def ai_weight(block: Any) -> tuple[float, bool]:
    fields = source.named(source.named(block).get("ai_weight", []))
    base = source.scalar(fields.get("weight", fields.get("factor", "0")))
    if base > 0:
        return base, False
    for key, value in source.pairs(source.named(block).get("ai_weight", [])):
        if key == "modifier" and isinstance(value, list) and "weight" in source.named(value):
            return source.scalar(source.named(value)["weight"]), "should_terraform_trigger" in source.named(value)
    return 0, False


def reroll(block: Any) -> bool:
    effect = source.named(source.named(block).get("effect", []))
    return source.named(effect.get("from", [])).get("reroll_deposits") == "yes"


def clears_blockers(block: Any) -> bool:
    effect = source.named(source.named(block).get("effect", []))
    return source.named(effect.get("from", [])).get("clear_blockers") == "yes"


TRAIT_IDS = {"trait_robot_aquatic": "robot-aquatic"}


def trait_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "has-trait", "value": TRAIT_IDS.get(str(raw).strip('"'), renames.generic(str(raw).strip('"').removeprefix("trait_")))}


def aquatic_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    found = {"op": "has-trait", "value": "aquatic"}
    return found if triggers.truthy(raw) else triggers.negation(found)


def link_row(block: Any, special: bool) -> dict[str, Any] | None:
    fields = source.named(block)
    raw_from, raw_to = fields["from"].strip('"'), fields["to"].strip('"')
    origin, target = renames.planet_class(raw_from), renames.planet_class(raw_to)
    row_id = f"{origin}>{target}"
    if not special and raw_to in FLAGGED_TARGETS:
        report.exclude_row(TABLE, f"{raw_from}>{raw_to}", f"needs {FLAGGED_TARGETS[raw_to]}")
        return None
    if raw_from == raw_to:
        report.exclude_row(TABLE, f"{raw_from}>{raw_to}", "wilderness origin link from a class to itself (Biogenesis wilderness empires, M36)")
        return None
    if source.named(source.named(block).get("condition", [])).get("always") == "no":
        report.exclude_row(TABLE, f"{raw_from}>{raw_to}", "condition is always off (evolutionary predators hook; the origin's own events convert the world)")
        return None
    for hook, reason in HOOK_ORIGINS.items():
        if hook in str(fields.get("potential", [])):
            report.exclude_row(TABLE, f"{raw_from}>{raw_to}", reason)
            return None
    for raw in (raw_from, raw_to):
        if raw in UNMODELLED_CLASSES:
            report.exclude_row(TABLE, f"{raw_from}>{raw_to}", UNMODELLED_CLASSES[raw])
            return None
    with triggers.leaf_mode({"has_trait": trait_leaf, "has_aquatic_trait": aquatic_leaf}, {}):
        potential = weights.compile_row_condition(link_condition(block), TABLE, row_id, "potential")
    if potential is None:
        return None
    if triggers.is_const(potential, False):
        report.exclude_row(TABLE, row_id, "potential never holds: needs a planet flag or country flag no modeled content sets (Azaryn nucleus, Toxoid relentless industrialists policy)")
        return None
    weight, gated = ai_weight(block)
    return {
        "id": row_id,
        "from": origin,
        "to": target,
        "cost": link_costs(block),
        "days": source.scalar(fields["duration"]),
        "prerequisites": link_techs(block),
        "potential": potential,
        "clearBlockers": clears_blockers(block),
        "rerollDeposits": reroll(block),
        "special": special,
        "aiWeight": weight,
        "gated": gated,
    }


def extract_terraform() -> dict[str, Any]:
    rows = []
    for name, special in [(name, False) for name in FILES] + [(SPECIAL_FILE, True)]:
        for key, block in source.parse(f"common/terraform/{name}.txt"):
            if key == "terraform_link" and isinstance(block, list):
                row = link_row(block, special)
                if row is not None:
                    rows.append(row)
    seen: dict[str, dict[str, Any]] = {}
    for row in rows:
        if row["id"] in seen and seen[row["id"]] != row:
            raise SystemExit(f"terraform link {row['id']} defined twice with different content")
        seen[row["id"]] = row
    rows = list(seen.values())
    return {"terraformLinks": output.sorted_rows(rows), "constants": [{"inhabitedTech": renames.generic(INHABITED_TECH)}]}
