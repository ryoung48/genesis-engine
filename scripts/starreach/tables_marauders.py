from __future__ import annotations

import re
from typing import Any

import source

# M52. Every number below is read from, or cited to, a 4.6.2 file. Line numbers refer to the 4.6.2 install.
MERCENARY_EFFECTS = "common/scripted_effects/mercenary_fleet_effects.txt"
MARAUDER_EFFECTS = "common/scripted_effects/marauder_scripted_effects.txt"
TRIBUTE_EFFECTS = "common/scripted_effects/marauder_tribute_effects.txt"
TRIBUTE_TRIGGERS = "common/scripted_triggers/02_scripted_triggers_marauders.txt"
GRAY_GOO_EFFECTS = "common/scripted_effects/gray_goo_effects.txt"
MARAUDER_EVENTS = "events/marauder_events.txt"
DESIGN_CLASSES = {"outrider": "marauder-corvette", "lancer": "marauder-destroyer", "void-champion": "marauder-cruiser", "ancestral-glory": "marauder-galleon"}
GOO_CLASSES = {"nanite-mothership": "graygoo-mothership", "nanite-interdictor": "graygoo-interdictor", "nanite-factory": "graygoo-factory"}
RAID_YEAR_STEPS = (40, 60, 80)
MERCENARY_FLEETS = {"large": ("create_armada_of_the_voidborn", "largemercallow", "largemerccost"), "medium": ("create_star_rider_flotilla", "mediummercallow", "mediummerccost"), "small": ("create_first_storm_wing", "smallmercallow", "smallmerccost")}
KHAN_FLEETS = {"first": "create_1st_khan_fleet", "second": "create_2nd_khan_fleet", "marauder": "create_marauder_fleet"}
AUXILIARY_FLEETS = {"small": "create_small_marauder_auxiliaries", "medium": "create_medium_marauder_auxiliaries", "large": "create_large_marauder_auxiliaries", "very-large": "create_very_large_marauder_auxiliaries"}
ROAMER_EFFECT = "create_graygoo_roamers_{index}"
ROAMER_COUNT = 7
TIERS = 6
UNBOUNDED = 1000000000
DESIGN_WORDS = {"outrider": "outrider", "lancer": "lancer", "void_champion": "void-champion", "ancestral_glory": "ancestral-glory", "nanite_mothership": "nanite-mothership", "nanite_interdictor": "nanite-interdictor", "nanite_factory": "nanite-factory"}


def ship_class(design: str) -> str:
    key = DESIGN_WORDS[design.lower().removeprefix("name_")]
    return DESIGN_CLASSES.get(key) or GOO_CLASSES[key]


def effect_block(relative: str, name: str) -> Any:
    return next(block for key, block in source.parse(relative) if key == name)


def collect_ships(block: Any, found: dict[str, int]) -> None:
    for key, value in source.pairs(block):
        if key == "while":
            fields = source.named(value)
            ship = ship_class(source.named(fields["create_ship"])["design"])
            found[ship] = found.get(ship, 0) + int(source.scalar(fields["count"]))
        elif isinstance(value, list):
            collect_ships(value, found)


def ship_counts(block: Any) -> list[dict[str, Any]]:
    found: dict[str, int] = {}
    collect_ships(block, found)
    return [{"ship": ship, "count": count} for ship, count in found.items()]


def raid_fleets() -> list[dict[str, Any]]:
    block = effect_block(MERCENARY_EFFECTS, "create_marauder_raiders")
    rows: list[dict[str, Any]] = []
    for index, (key, value) in enumerate(source.pairs(block)):
        if key not in ("if", "else_if", "else"):
            continue
        before = RAID_YEAR_STEPS[len(rows)] if len(rows) < len(RAID_YEAR_STEPS) else UNBOUNDED
        if key != "else":
            limit = source.named(source.named(value)["limit"])
            assert source.scalar(limit["years_passed"]) == before
        rows.append({"beforeYear": before, "fleet": ship_counts(value)})
    return rows


def event_text() -> str:
    return (source.INSTALL / MARAUDER_EVENTS).read_text(encoding="utf-8-sig")


def event_chunk(marker: str, length: int) -> str:
    text = event_text()
    start = text.index(marker)
    return text[start : start + length]


def income_limits() -> list[int]:
    chunk = event_chunk("id = marauder.101", 3200)
    return sorted({int(value) for value in re.findall(r"minerals value <= (\d+)", chunk)})


def hit_amounts() -> list[tuple[int, int, int]]:
    chunk = event_chunk("id = marauder.104", 3400)
    return [(int(energy), int(minerals), int(food)) for energy, minerals, food in re.findall(r"energy = -(\d+)\s*minerals = -(\d+)\s*food = -(\d+)", chunk)][:TIERS]


def tribute_rows() -> list[dict[str, Any]]:
    limits = income_limits()
    hits = hit_amounts()
    assert len(limits) == TIERS - 1 and len(hits) == TIERS
    rows = []
    for tier in range(TIERS):
        cost = -source.file_variable(TRIBUTE_EFFECTS, f"tributecost{tier + 1}")
        raided = -source.file_variable(TRIBUTE_EFFECTS, f"tributecostraided{tier + 1}")
        allow = source.file_variable(TRIBUTE_TRIGGERS, f"tributeallow{tier + 1}")
        assert cost == allow
        energy, minerals, food = hits[tier]
        rows.append({"maxIncome": limits[tier] if tier < len(limits) else UNBOUNDED, "cost": cost, "raidedCost": raided, "hitEnergy": energy, "hitMinerals": minerals, "hitFood": food})
    return rows


def mercenary_rows() -> list[dict[str, Any]]:
    rows = []
    for fleet, (effect, allow, cost) in MERCENARY_FLEETS.items():
        rows.append({"id": fleet, "allow": source.variable(allow), "cost": -source.variable(cost), "fleet": ship_counts(effect_block(MERCENARY_EFFECTS, effect))})
    return rows


def khan_fleets() -> dict[str, Any]:
    return {name: ship_counts(effect_block(MARAUDER_EFFECTS, effect)) for name, effect in KHAN_FLEETS.items()}


def garrison_fleet() -> list[dict[str, Any]]:
    chunk = event_chunk('name = "NAME_Garrison_Fleet"', 1500)
    counts = [(int(count), design) for count, design in re.findall(r"count = (\d+)\s*create_ship = \{[^}]*?design = \"(NAME_\w+)\"", chunk)]
    return [{"ship": ship_class(design), "count": count} for count, design in counts]


def auxiliary_rows() -> list[dict[str, Any]]:
    return [{"id": row, "fleet": ship_counts(effect_block(MARAUDER_EFFECTS, effect))} for row, effect in AUXILIARY_FLEETS.items()]


def goo_ships(block: Any) -> list[dict[str, Any]]:
    counts: dict[str, int] = {}
    for key, value in source.pairs(block):
        if key == "create_ship":
            ship = ship_class(source.named(value)["design"])
            counts[ship] = counts.get(ship, 0) + 1
        if key == "while":
            fields = source.named(value)
            ship = ship_class(source.named(fields["create_ship"])["design"])
            counts[ship] = counts.get(ship, 0) + int(source.scalar(fields["count"]))
    return [{"ship": ship, "count": count} for ship, count in counts.items()]


def roamer_rows() -> list[dict[str, Any]]:
    text = (source.INSTALL / GRAY_GOO_EFFECTS).read_text(encoding="utf-8-sig")
    rows = []
    for index in range(1, ROAMER_COUNT + 1):
        name = ROAMER_EFFECT.format(index=index)
        start = text.index(f"{name} = {{")
        chunk = text[start : text.index("\ncreate_", start + 10)]
        difficulty = int(re.search(r"is_difficulty > (\d)", chunk).group(1))
        interdictors = int(re.search(r"count = (\d+)", chunk).group(1))
        rows.append({"mothershipAboveDifficulty": difficulty, "interdictors": interdictors})
    return rows


def gray_goo() -> dict[str, Any]:
    ships = goo_ships(effect_block(GRAY_GOO_EFFECTS, "create_graygoo_ships_1"))
    return {"fleet": ships, "roamers": roamer_rows(), "garrisonFleets": 4, "waveDays": 3600, "factoryReinforceFleets": 3}


def marauder_tables() -> dict[str, Any]:
    return {
        "tributes": tribute_rows(),
        "raidFleets": raid_fleets(),
        "mercenaries": mercenary_rows(),
        "khanFleets": khan_fleets(),
        "garrisonFleet": garrison_fleet(),
        "auxiliaries": auxiliary_rows(),
    }
