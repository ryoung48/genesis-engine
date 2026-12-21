from __future__ import annotations

from typing import Any

import report
import source
import tables_rings as rings
import tables_starbases as sb

TABLE = "nomads"
ARKSHIP_TYPE_FILE = "common/starbase_types/06_arkship_starbase_types.txt"
ARKSHIP_DESIGN_FILE = "common/inline_scripts/arkship/ai_design.txt"
WAYSTATION_TYPE_FILE = "common/starbase_types/01_waystation_types.txt"
WAYSTATION_DESIGN_FILE = "common/inline_scripts/waystation/ai_design.txt"
WAYSTATION_TYPE_WEIGHT_FILE = "common/inline_scripts/waystation/type_weight.txt"
TRIGGER_AI_FILE = rings.TRIGGER_AI_FILE
ARKSHIP_TYPES = {
    "sarkship_capital": "capital",
    "sarkship_civilian": "civilian",
    "sarkship_scientific": "science",
    "sarkship_military": "military",
}
WAYSTATION_TYPES = {
    "swaystation": "generic",
    "swaystation_energy": "energy",
    "swaystation_mining": "mining",
    "swaystation_research": "research",
}
EXCLUDED_WAYSTATION_TYPES = {"swaystation_piracy": "pirate waystations need can_build_pirate_waystation_module (pirate modules are not modelled)"}
HOMICIDAL = "is_homicidal"
USES_FOOD = "country_uses_food"
NETWORK_COLLECTION = "waystation_network_has_remote_collection"


def type_params(block: Any) -> dict[str, float]:
    params: dict[str, float] = {}
    for key, value in block:
        if key == "inline_script" and isinstance(value, list):
            for name, item in value:
                if name != "script":
                    params[name] = source.scalar(item)
    return params


def design_items(relative: str) -> dict[str, tuple[str, Any]]:
    design = source.named(source.parse(relative)[0][1])
    found: dict[str, tuple[str, Any]] = {}
    for section in ("modules", "buildings"):
        for key, value in source.pairs(design.get(section, [])):
            base = source.named(value).get("base")
            found[key] = (str(base).strip("$"), value)
    return found


def arkship_rows(modules: dict[str, str], spinal: dict[str, tuple[str, str]], buildings: dict[str, str]) -> list[dict[str, Any]]:
    items = design_items(ARKSHIP_DESIGN_FILE)
    designation_blocks = sb.keyed_blocks(TRIGGER_AI_FILE)
    blocks = sb.keyed_blocks(ARKSHIP_TYPE_FILE)
    rows = []
    for key, type_id in ARKSHIP_TYPES.items():
        params = type_params(blocks[key])
        entries = []
        for item, (param, value) in items.items():
            if item in modules:
                kind, ident = "module", modules[item]
            elif item in spinal:
                kind, ident = "spinal", spinal[item][0]
            elif item in buildings:
                kind, ident = "building", buildings[item]
            else:
                continue
            matches = []
            for modifier in sb.entries_named(value, "modifier"):
                named = source.named(modifier)
                colony = named.get("colony?")
                if "add" not in named or colony is None:
                    continue
                designations: set[str] = set()
                for trigger in rings.DESIGNATION_TRIGGERS:
                    if sb.has_key(colony, {trigger}):
                        designations.update(rings.designations_of(trigger, designation_blocks))
                matches.append({"add": source.scalar(named["add"]), "designations": sorted(designations), "buildings": []})
            entries.append({"id": ident, "kind": kind, "base": params[param], "matches": matches})
        rows.append({"id": type_id, "items": entries})
    return rows


def factor_of(value: Any, trigger: str) -> float | None:
    for modifier in sb.entries_named(value, "modifier"):
        if sb.has_key(modifier, {trigger}):
            return source.scalar(source.named(modifier).get("factor"))
    return None


def waystation_rows(modules: dict[str, str]) -> list[dict[str, Any]]:
    items = design_items(WAYSTATION_DESIGN_FILE)
    blocks = sb.keyed_blocks(WAYSTATION_TYPE_FILE)
    per_deposit = None
    weight_script = source.parse(WAYSTATION_TYPE_WEIGHT_FILE)[0][1]
    for modifier in sb.entries_named(weight_script, "complex_trigger_modifier"):
        per_deposit = source.scalar(source.named(modifier)["mult"])
    rows = []
    for key, type_id in WAYSTATION_TYPES.items():
        block = blocks[key]
        params = type_params(block)
        fields = source.named(block)
        base = source.scalar(source.named(fields["weight_modifier"])["base"]) if "weight_modifier" in fields else params["BASE_WEIGHT"]
        entries = []
        for item, (param, value) in items.items():
            if item not in modules:
                continue
            entries.append({
                "id": modules[item],
                "weight": params[param],
                "homicidalFactor": factor_of(value, HOMICIDAL) if factor_of(value, HOMICIDAL) is not None else 1,
                "needsFood": factor_of(value, USES_FOOD) == 0,
                "oncePerNetwork": factor_of(value, NETWORK_COLLECTION) == 0,
            })
        rows.append({"id": type_id, "base": base, "perDeposit": 0 if type_id == "generic" else per_deposit, "items": entries})
    for key, reason in EXCLUDED_WAYSTATION_TYPES.items():
        report.exclude_row(TABLE, key.replace("_", "-"), reason)
    return rows
