from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import output  # noqa: E402
import prune  # noqa: E402
import report  # noqa: E402
import source  # noqa: E402
import tables_actors  # noqa: E402
import tables_ai_budget  # noqa: E402
import tables_archaeology  # noqa: E402  # M29
import tables_armies  # noqa: E402
import tables_automation  # noqa: E402
import tables_colony_names  # noqa: E402
import tables_community  # noqa: E402
import tables_crime  # noqa: E402
import tables_deposits  # noqa: E402
import tables_distant_stars  # noqa: E402  # M25
import tables_extreme_frontiers  # noqa: E402  # M45
import tables_infernals  # noqa: E402  # M43
import tables_origin_chains  # noqa: E402  # ORIGINS24
import tables_paragons  # noqa: E402  # M42
import tables_crisis_paths  # noqa: E402  # M41
import tables_diplomacy  # noqa: E402
import tables_council  # noqa: E402
import tables_auras  # noqa: E402
import tables_shroud  # noqa: E402
import tables_economy  # noqa: E402
import tables_enclaves  # noqa: E402
import tables_branch_offices  # noqa: E402  # M31
import tables_caravaneers  # noqa: E402  # M31
import tables_espionage  # noqa: E402
import tables_discoveries
import tables_events  # noqa: E402
import tables_archive  # noqa: E402  # M39
import tables_bioships  # noqa: E402  # M35
import tables_evopred  # noqa: E402  # M36
import tables_mutation  # noqa: E402  # M36
import tables_fauna  # noqa: E402
import tables_factions  # noqa: E402
import tables_federations  # noqa: E402
import tables_focus  # noqa: E402
import tables_galaxy  # noqa: E402
import tables_gestalt  # noqa: E402
import government_unmapped
import tables_government  # noqa: E402
import tables_leaders  # noqa: E402
import tables_market  # noqa: E402
import tables_megastructures  # noqa: E402
import tables_natives  # noqa: E402
import tables_origins  # noqa: E402
import tables_policies  # noqa: E402
import tables_relics  # noqa: E402
import tables_rights  # noqa: E402
import tables_rings  # noqa: E402  # M33
import tables_nomads  # noqa: E402  # M37
import tables_score  # noqa: E402
import tables_sectors  # noqa: E402
import tables_shortages  # noqa: E402
import tables_situations  # noqa: E402
import tables_ships  # noqa: E402
import tables_species  # noqa: E402
import tables_special  # noqa: E402  # M24
import tables_apocalypse  # noqa: E402  # M32
import tables_species_ext  # noqa: E402
import tables_starbases  # noqa: E402
import tables_holdings  # noqa: E402  M34
import tables_subjects  # noqa: E402
import tables_technology  # noqa: E402
import tables_terraform  # noqa: E402
import tables_traditions  # noqa: E402
import tables_unrest  # noqa: E402
import tables_voidworms  # noqa: E402  # M39b
import tables_war  # noqa: E402
import tables_worlds  # noqa: E402

TABLES = {
    "galaxy-shapes.json": tables_galaxy.extract_shapes,
    "galaxy-size.json": tables_galaxy.extract_size,
    "star-classes.json": tables_galaxy.extract_star_classes,
    "planet-classes.json": tables_galaxy.extract_planet_classes,
    "system-templates.json": tables_origins.extract_system_templates,
    "deposits.json": tables_special.extract_deposits,  # M24 adds special-system deposit rows
    "blockers.json": tables_deposits.extract_blockers,
    "species-traits.json": tables_species.extract_species_traits,
    "habitability.json": tables_species.extract_habitability,
    "species-ext.json": tables_species_ext.extract_species_ext,
    "ethics.json": tables_government.extract_ethics,
    "authorities.json": tables_government.extract_authorities,
    "civics.json": tables_government.extract_civics,
    "origins.json": tables_origins.extract_origins,
    "worlds.json": tables_worlds.extract_worlds,
    "economy.json": tables_economy.extract_economy,
    "rights.json": tables_rights.extract_rights,
    "gestalt.json": tables_gestalt.extract_gestalt,
    "ships.json": tables_ships.extract_ships,
    "starbases.json": tables_starbases.extract_starbases,
    "rings.json": tables_rings.extract_rings,  # M33
    "nomads.json": tables_nomads.extract_nomads,  # M37
    "armies.json": tables_armies.extract_armies,
    "leader-classes.json": tables_leaders.extract_classes,
    "leader-traits.json": tables_leaders.extract_traits,
    "designations.json": tables_sectors.extract_designations,
    "country-focus.json": tables_focus.extract_focus,
    "sector-types.json": tables_sectors.extract_sector_types,
    "decisions.json": tables_origins.extract_decisions,
    "traditions.json": tables_traditions.extract_traditions,
    "policies.json": tables_policies.extract_policies,
    "edicts.json": tables_policies.extract_edicts,
    "factions.json": tables_factions.extract_factions,
    "council.json": tables_council.extract_council,
    "shroud.json": tables_shroud.extract_shroud,
    "auras.json": tables_auras.extract_auras,  # M46f
    "market.json": tables_market.extract_market,
    "diplomacy.json": tables_diplomacy.extract_diplomacy,
    "subjects.json": tables_subjects.extract_subjects,
    "holdings.json": tables_holdings.extract_holdings,  # M34
    "federations.json": tables_federations.extract_federations,
    "war.json": tables_war.extract_war,
    "unrest.json": tables_unrest.extract_unrest,
    "shortages.json": tables_shortages.extract_shortages,
    "situations.json": tables_situations.extract_situations,
    "crime.json": tables_crime.extract_crime,
    "espionage.json": tables_espionage.extract_espionage,
    "community.json": tables_community.extract_community,
    "megastructures.json": tables_megastructures.extract_megastructures,
    "terraform.json": tables_terraform.extract_terraform,
    "events.json": tables_events.extract_events,
    "discoveries.json": tables_discoveries.extract,
    "actors.json": tables_actors.extract_actors,
    "ai-budget.json": tables_ai_budget.extract_ai_budget,
    "natives.json": tables_natives.extract_natives,
    "fauna.json": tables_fauna.extract_fauna,
    "bio-ships.json": tables_bioships.extract_bioships,  # M35
    "evopred.json": tables_evopred.extract_evopred,  # M36
    "mutation.json": tables_mutation.extract_mutation,  # M36
    "archive.json": tables_archive.extract_archive,  # M39
    "voidworms.json": tables_voidworms.extract_voidworms,  # M39b
    "score.json": tables_score.extract_score,
    "relics.json": tables_relics.extract_relics,
    "artifacts.json": tables_relics.extract_artifacts,
    "archaeology.json": tables_archaeology.extract_archaeology,  # M29
    "enclaves.json": tables_enclaves.extract_enclaves,
    "projects.json": tables_enclaves.extract_projects,
    "branch-offices.json": tables_branch_offices.extract_branch_offices,  # M31
    "caravaneers.json": tables_caravaneers.extract_caravaneers,  # M31
    "apocalypse.json": tables_apocalypse.extract_apocalypse,  # M32
    "special-systems.json": tables_special.extract_special_systems,  # M24
    "distant-stars.json": tables_distant_stars.extract_distant_stars,  # M25
    "extreme-frontiers.json": tables_extreme_frontiers.extract_extreme_frontiers,  # M45
    "origin-chains.json": tables_origin_chains.extract_origin_chains,  # ORIGINS24
    "paragons.json": tables_paragons.extract_paragons,  # M42
    "crisis-paths.json": tables_crisis_paths.extract_crisis_paths,  # M41
    "infernals.json": tables_infernals.extract_infernals,  # M43
}


def settle(tables: dict[str, dict]) -> dict[str, dict]:
    for _ in range(4):
        alive = prune.alive_references(tables)
        pruned = {name: prune.prune_conditions(data, alive, name) for name, data in tables.items()}
        if pruned == tables:
            break
        tables = pruned
    return tables


def main() -> None:
    if not source.INSTALL.is_dir():
        sys.exit(f"Stellaris install not found at {source.INSTALL}; set STELLARIS_DIR")
    extracted = {name: extract() for name, extract in TABLES.items()}
    tables_government.admit_gate_only(extracted)
    tables = settle(extracted)
    tables = settle({**tables, "technology.json": tables_technology.extract_technology(tables), "automation.json": tables_automation.extract_automation(tables), "colony-names.json": tables_colony_names.extract_colony_names(tables)})
    tables["origins.json"] = tables_origins.finalize(tables)
    tables_origins.report_deferred()
    for name, data in tables.items():
        output.write_json(name, data)
    government_unmapped.write()
    report.write(source.OUTPUT_DIR / "REPORT.md")


if __name__ == "__main__":
    main()
