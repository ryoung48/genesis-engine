from collections import Counter
from fractions import Fraction as F
import csv
import json
import re

import source
import renames

cw = source.cw
pairs = source.pairs
OUT = source.REPO_ROOT / "stats"
EVENTS = {}
EFFECTS = {}
PROJECTS = {}
FILES = {}
SKIPS = Counter()
CALLS = Counter()
LEDGER = []
ROOTS = []
UNRESOLVED = Counter()
DIRECT = {}
ANOMALIES = []
SITES = []
CATEGORIES = {
    "Income": "add_monthly_resource_mult",
    "Resources": "add_resource add_alloys add_dark_matter add_rare_crystals add_zro add_exotic_gases",
    "Artifacts": "add_minor_artifacts",
    "Relic": "add_relic",
    "Collection": "give_specimen add_to_vivarium",
    "Deposit": "add_deposit set_deposit",
    "Technology": "add_research_option add_tech_progress give_technology add_random_research_option",
    "Modifier": "add_modifier add_opinion_modifier",
    "Leader": "add_skill return_leader_from_exile change_leader_class remove_all_negative_traits create_leader add_trait add_skill_without_trait_selection add_experience",
    "Ship": "create_fleet create_ship create_ship_design add_ship_design create_mining_station create_research_station create_starbase create_fleet_from_naval_cap",
    "Population": "create_colony change_species_characteristics change_dominant_species create_pop_group create_species create_generic_presapient_species",
    "World": "change_pc add_building add_district add_zone add_blocker change_planet_size set_planet_size remove_blocker terraform_planet",
    "Project": "enable_special_project",
    "Discovery": "create_archaeological_site add_anomaly",
    "Progress": "add_event_chain_counter add_situation_progress start_situation add_progress add_stage_clues add_intel",
    "Diplomacy": "add_trust add_favors add_loyalty add_cohesion force_add_civic add_tradition unlock_council_slots",
    "System": "spawn_system add_hyperlane add_seen_bypass_type create_cosmic_storm",
    "Army": "create_army create_army_transport",
    "Loss": "kill_leader delete_ship delete_fleet remove_planet destroy_country kill_pop_group remove_all_buildings remove_megastructure remove_district remove_building kill_exiled_leader destroy_fleet destroy_ship destroy_colony remove_trait remove_modifier remove_deposit clear_deposits remove_relic remove_resource",
}
FAMILY = {key: name for name, keys in CATEGORIES.items() for key in keys.split()}
IGNORE = set(
    """trigger exclusive_trigger expire_site_event potential allow ai_chance ai_weight chance weight modifier name desc title text
custom_tooltip custom_tooltip_with_params custom_description tooltip fail_text response_text
picture show_sound sound location icon days months id is_triggered_only hide_window
effect_tooltip_only is_dialog_only show_notification trigger_fail_text log option_name
create_message create_point_of_interest create_ambient_object custom_gui
play_sound set_timed_country_flag set_timed_planet_flag set_timed_star_flag
set_variable change_variable subtract_variable multiply_variable divide_variable
add_to_variable_list save_event_target_as save_global_event_target_as
""".split()
)
SCOPES = set(
    "owner from prev root this capital_scope solar_system leader fleet ship planet country controller space_owner star system".split()
)
NUM = re.compile(r"^-?\d+(?:\.\d+)?$")


def fields(block):
    return source.named(pairs(block))


def show(value):
    if isinstance(value, str):
        return value
    if not pairs(value):
        return " ".join(map(str, value))
    return " ".join(
        (
            str(e[1])
            if e[0] is None
            else f"{e[0]}{cw.op_of(e)}{show(e[1]) if isinstance(e[1],str) else '('+show(e[1])+')'}"
        )
        for e in value
    )


def index_sources():
    for folder in (
        "events",
        "common/scripted_effects",
        "common/special_projects",
        "common/anomalies",
        "common/archaeological_site_types",
    ):
        for path in sorted((source.INSTALL / folder).glob("*.txt")):
            for key, block in cw.parse_file_resolved(path, source.global_variables()):
                if not key or not pairs(block):
                    continue
                d = fields(block)
                if folder == "events" and "id" in d:
                    ident = d["id"]
                    EVENTS[ident] = block
                elif folder.endswith("effects"):
                    ident = key
                    EFFECTS[key] = block
                elif folder.endswith("projects") and "key" in d:
                    ident = d["key"]
                    PROJECTS[ident] = block
                elif folder.endswith("anomalies") and "level" in d:
                    ident = key
                    ANOMALIES.append((key, block))
                elif folder.endswith("types") and "stage" in d:
                    ident = key
                    SITES.append((key, block))
                else:
                    continue
                FILES[ident] = path.name


def expand(args):
    value, params = args
    if isinstance(value, str):
        return re.sub(
            r"\$(\w+)(?:\|([^$]*))?\$",
            lambda m: params.get(m[1], m[2] if m[2] != None else m[0]),
            value,
        )
    if not pairs(value):
        return value
    return [
        cw.Entry(expand((k, params)) if k else k, expand((v, params)), cw.op_of(e))
        for e in value
        for k, v in [e]
    ]


def inline(block):
    result = []
    for entry in pairs(block):
        key, value = entry
        if key != "inline_script":
            result.append(entry)
            continue
        args = fields(value)
        name = args.get("script", value if isinstance(value, str) else "")
        path = source.COMMON / "inline_scripts" / (name + ".txt")
        if not path.is_file() or not path.resolve().is_relative_to(
            source.COMMON.resolve()
        ):
            UNRESOLVED["inline " + name] += 1
            continue
        template = source.parse(str(path.relative_to(source.INSTALL)))
        result.extend(
            pairs(
                expand(
                    (template, {k: v for k, v in args.items() if isinstance(v, str)})
                )
            )
        )
    return result


def either(branches):
    result = {}
    for b in branches:
        for key, (lo, hi) in b.items():
            a, z = result.get(key, (0, 0))
            result[key] = (1 - (1 - a) * (1 - lo), 1 - (1 - z) * (1 - hi))
    return result


def mix(args):
    branches, weights = args
    result = {}
    for key in set().union(*branches):
        vals = [b.get(key, (0, 0)) for b in branches]
        if weights:
            result[key] = tuple(
                sum(w * v[i] for w, v in zip(weights, vals)) for i in (0, 1)
            )
        else:
            result[key] = min(x for x, y in vals), max(y for x, y in vals)
    return result


def describe(args):
    key, value = args
    d = fields(value)
    if not d:
        return show(value)
    if key in (
        "add_resource",
        "add_monthly_resource_mult",
        "add_tech_progress",
        "add_modifier",
        "add_opinion_modifier",
    ):
        return show(value)
    summary = [
        f"{k}={v}"
        for k, v in pairs(value)
        if k
        in (
            "type",
            "name",
            "design",
            "class",
            "skill",
            "key",
            "modifier",
            "technology",
            "tech",
            "id",
            "trait",
            "size",
            "species",
            "count",
            "owner",
            "relic",
            "target",
            "category",
        )
        and isinstance(v, str)
    ]
    return " ".join(summary) or key


def trace(args):
    root, path, gates, factor, refs, block = args
    parts = []

    def descend(step):
        tag, child, gate, chance, ref = step
        if chance == 0:
            return {}
        if ref and ref in refs:
            UNRESOLVED["cycle " + ref] += 1
            return {}
        return trace(
            (
                root,
                path + [tag],
                gates + ([gate] if gate else []),
                factor * chance,
                refs + ([ref] if ref else []),
                child,
            )
        )

    def split(group):
        kind, choices, weights = group
        dist = None
        if weights and all(NUM.fullmatch(w) for w in weights):
            nums = [F(w) for w in weights]
            if min(nums) >= 0 and sum(nums):
                dist = [n / sum(nums) for n in nums]
        possibilities = []
        for i, (child, cond) in enumerate(choices):
            p = dist[i] if dist else F(1)
            tag = f"{kind}[{i+1}]"
            gate = "" if dist else tag + " " + cond
            possibilities.append(
                descend((tag + (f" {p}" if dist else ""), child, gate, p, ""))
            )
        return mix((possibilities, dist))

    entries = inline(block)
    i = 0
    while i < len(entries):
        key, value = entries[i]
        i += 1
        if key in ("LIMIT", "IF", "ELSE", "ELSE_IF", "FROM", "ROOT", "OWNER", "PREV"):
            key = key.lower()
        if not key or key in IGNORE:
            continue
        d = fields(value)
        if key in ("if", "IF"):
            branches = [(value, show(d.get("limit", [])))]
            while i < len(entries) and str(entries[i][0]).lower() in (
                "else_if",
                "else",
            ):
                k, b = entries[i]
                i += 1
                branches.append((b, show(fields(b).get("limit", [])) or "else"))
                if k.lower() == "else":
                    break
            if branches[-1][1] != "else":
                branches.append(([], "otherwise"))
            if branches[0][1] == "has_ancrel=yes":
                parts.append(descend(("Ancient Relics enabled", value, "", 1, "")))
            else:
                parts.append(split(("if", branches, None)))
        elif key == "option":
            opts = [value]
            while i < len(entries) and entries[i][0] == "option":
                opts.append(entries[i][1])
                i += 1
            choices = []
            weights = []
            for opt in opts:
                f = fields(opt)
                ai = fields(f.get("ai_chance", []))
                choices.append(
                    (
                        opt,
                        show(f.get("trigger", f.get("exclusive_trigger", [])))
                        + " AI "
                        + show(f.get("ai_chance", [])),
                    )
                )
                weights.append(str(ai.get("factor", ai.get("base", "1"))))
            if any(
                "exclusive_trigger" in fields(o)
                or "trigger" in fields(o)
                or "modifier" in fields(fields(o).get("ai_chance", []))
                for o in opts
            ):
                weights = None
            elif len(opts) > 1 and not all("ai_chance" in fields(o) for o in opts):
                weights = None
            if len(opts) == 1 and (
                "trigger" in fields(opts[0]) or "exclusive_trigger" in fields(opts[0])
            ):
                choices.append(([], "no eligible option"))
            parts.append(
                split(("option", choices, weights if len(choices) > 1 else ["1"]))
            )
        elif key in ("random_list", "locked_random_list", "switch", "inverted_switch"):
            choices = []
            weights = []
            for w, b in inline(value):
                if not isinstance(b, list):
                    continue
                guards = " ".join(
                    show(v) for k, v in pairs(b) if k in ("modifier", "trigger")
                )
                choices.append((b, str(w) + " " + guards))
                weights.append("dynamic" if guards or "switch" in key else str(w))
            if "switch" in key and "default" not in d:
                choices.append(([], "default"))
            parts.append(split((key, choices, weights)))
        elif key in ("random", "locked_random"):
            chance = str(d.get("chance", ""))
            weights = (
                [chance, str(100 - int(chance))]
                if chance.isdigit() and "modifier" not in d
                else None
            )
            parts.append(
                split((key, [(value, "chance " + chance), ([], "miss")], weights))
            )
        elif key in FAMILY:
            family = FAMILY[key]
            if key == "add_resource" and "minor_artifacts" in d:
                family = "Artifacts"
            item = describe((key, value))
            LEDGER.append(
                [
                    *root,
                    family,
                    key,
                    item,
                    str(factor),
                    " / ".join(gates),
                    " > ".join(path),
                    FILES.get(refs[-1], ""),
                ]
            )
            hits = {family: (1, 1)}
            if family == "Artifacts":
                hits["Artifacts " + str(d.get("minor_artifacts", item))] = (1, 1)
            if family == "Relic":
                hits["Relic " + item] = (1, 1)

            parts.append(hits)
            for k, b in pairs(value):
                if k in (
                    "effect",
                    "init_effect",
                    "on_created",
                    "after",
                    "on_spawn",
                    "init_effects",
                ):
                    parts.append(descend((key + "." + k, b, "", 1, "")))
            if key == "enable_special_project" and DIRECT:
                project = d.get("name", "")
                if project in PROJECTS:
                    b = fields(PROJECTS[project]).get("on_success", [])
                    parts.append(
                        mix(
                            (
                                [
                                    {},
                                    descend(
                                        (
                                            project,
                                            b,
                                            "project completed " + project,
                                            1,
                                            project,
                                        )
                                    ),
                                ],
                                None,
                            )
                        )
                    )
                else:
                    UNRESOLVED["project " + str(project)] += 1
        elif key in EFFECTS:
            params = {k: v for k, v in pairs(value) if isinstance(v, str)}
            b = expand((EFFECTS[key], params)) if params else EFFECTS[key]
            CALLS[key] += 1
            parts.append(descend((key, b, "", 1, key)))
        elif key in (
            "country_event",
            "fleet_event",
            "planet_event",
            "ship_event",
            "anomaly_event",
            "event",
            "system_event",
            "pop_event",
            "starbase_event",
            "leader_event",
            "archaeological_site_event",
            "first_contact_event",
            "situation_event",
            "sector_event",
            "army_event",
            "species_event",
            "astral_rift_event",
            "observer_event",
            "carrier_event",
        ):
            target = d.get("id", value if isinstance(value, str) else "")
            if target.startswith("tutorial."):
                continue
            if target not in EVENTS:
                UNRESOLVED["event " + target] += 1
                continue
            body = EVENTS[target]
            gate = " ".join(
                f"{k}={v}"
                for k, v in pairs(value)
                if k in ("days", "months", "years", "random", "random_days")
            )
            if "trigger" in fields(body) or "exclusive_trigger" in fields(body):
                gate += " trigger " + show(
                    fields(body).get("trigger", fields(body).get("exclusive_trigger"))
                )
            if not DIRECT and (
                gate or target.startswith("crisis.") or target.startswith("story.")
            ):
                continue
            result = descend((target, body, gate, 1, target))
            parts.append(mix(([{}, result], None)) if gate else result)
        elif pairs(value):
            gate = (
                ""
                if key in ("immediate", "after", "hidden_effect", "effect")
                or all(k in SCOPES for k in key.split("."))
                else key
            )
            if gate:
                SKIPS["scope " + key] += 1
            result = descend((key, value, gate, 1, ""))
            parts.append(mix(([{}, result], None)) if gate else result)
        else:
            SKIPS[key] += 1
    return either(parts)


def run_pass():
    cohorts = {
        row["id"]: row["spawn"]
        for row in json.loads(
            (source.OUTPUT_DIR / "archaeology.json").read_text(encoding="utf8")
        )["sites"]
    }

    def add(args):
        root, block, meta = args
        result = trace((root, [root[-1]], [], F(1), [root[-1]], block))
        ROOTS.append([root, meta, {k: [str(x) for x in v] for k, v in result.items()}])

    for key, block in ANOMALIES:
        d = fields(block)
        outcomes = d["on_success"]
        for i, (w, b) in enumerate(
            outcomes if isinstance(outcomes, list) else [("1", outcomes)]
        ):
            f = fields(b)
            e = b if isinstance(b, str) else f.get("anomaly_event", f.get("ship_event"))
            add(
                (
                    ["anomaly", key, i + 1, d["level"], "success", e],
                    EVENTS[e],
                    [
                        w,
                        f.get("max_once", "yes"),
                        f.get("max_once_global", "no"),
                        d.get("max_once", "no"),
                        d.get("max_once_global", "no"),
                        show(b) if f else "",
                    ],
                )
            )
        if "on_spawn" in d:
            add((["anomaly", key, 0, d["level"], "spawn", key], d["on_spawn"], []))
    for key, block in SITES:
        group = cohorts.get(renames.generic(key), "excluded")
        stages = cw.get_all(block, "stage")
        for i, stage in enumerate(stages):
            d = fields(stage)
            e = d["event"]
            pos = "first" if i == 0 else "last" if i + 1 == len(stages) else "middle"
            add(
                (
                    [group, key, i + 1, show(d["difficulty"]), pos, e],
                    EVENTS[e],
                    [fields(block).get("max_instances", "")],
                )
            )
        for k, v in block:
            if k in ("on_roll_failed", "on_create", "on_visible"):
                add(([group, key, 0, "", k, key], v, []))


def extract():
    index_sources()
    run_pass()
    DIRECT.update({tuple(a): c for a, meta, c in ROOTS})
    ROOTS.clear()
    LEDGER.clear()
    UNRESOLVED.clear()
    SKIPS.clear()
    CALLS.clear()
    run_pass()
    assert len(ANOMALIES) == 327 and len(SITES) == 124
    assert sum(1 for a, b, c in ROOTS if a[4] == "success") == 406
    assert sum(1 for a, b, c in ROOTS if a[0] != "anomaly" and a[2]) == 478
    assert all(0 <= F(lo) <= F(hi) <= 1 for a, b, c in ROOTS for lo, hi in c.values())
    export_tables()
    output = {
        "resolution": [DIRECT[tuple(a)] for a, meta, c in ROOTS],
        "files": FILES,
        "roots": ROOTS,
        "leaves": LEDGER,
        "missing": UNRESOLVED,
        "other": SKIPS,
        "calls": CALLS,
    }
    (OUT / "sr-deep.json").write_text(
        json.dumps(output, ensure_ascii=False), encoding="utf8"
    )
    print(len(ROOTS), len(LEDGER), len(CALLS), UNRESOLVED.most_common(35))
    print([k for k in SKIPS if k.endswith("_event")])
    print(Counter(r[6] for r in LEDGER))


def band(pair):
    if not pair:
        return ""
    return pair[0] if pair[0] == pair[1] else "..".join(pair)


def export_tables():
    from collections import defaultdict

    folder = source.REPO_ROOT / "docs" / "starreach"
    assert "4.6.2" in (source.INSTALL / "launcher-settings.json").read_text(
        encoding="utf-8-sig"
    )
    by_event = {a[5]: c for a, meta, c in ROOTS if a[2]}
    assert by_event["ancrel.9291"]["Project"] == ["19/20", "19/20"]
    assert by_event["ancrel.9291"]["Ship"] == ["1", "1"]
    assert by_event["ancrel.9126"]["Leader"] == ["1/3", "1/3"]
    assert by_event["ancrel.9291"]["Artifacts 50"] == ["1/3", "1/3"]
    assert by_event["aianom.1"]["Income"] == ["1", "1"]
    assert all(
        "Relic r_contingency_core" not in c
        for a, c in DIRECT.items()
        if a[-1] == "ancrel.11015"
    )
    assert by_event["ancrel.24"]["Relic r_omnicodex"] == ["1", "1"]
    assert {x[9] for x in LEDGER if x[5] == "aianom.1" and x[6] == "Income"} == {
        "9/19",
        "6/19",
        "3/19",
        "1/19",
    }
    labels = ["pool", "source_key", "entry", "difficulty", "phase", "event"]
    details = defaultdict(set)
    for entry in LEDGER:
        kind, op, item = entry[6:9]
        if entry[10] or "story." in entry[11] or "crisis." in entry[11]:
            continue
        if kind in (
            "Ship",
            "Leader",
            "Collection",
            "Relic",
            "Technology",
            "Deposit",
            "Project",
            "Artifacts",
            "Income",
            "Resources",
            "Modifier",
        ):
            details[tuple(entry[:6])].add(op + " " + item.replace("@\\[", "@["))
    with (folder / "discovery-rewards.csv").open(
        "w", encoding="utf-8-sig", newline=""
    ) as stream:
        out = csv.writer(stream, lineterminator="\n")
        out.writerow(
            labels
            + [
                "source_file",
                "event_file",
                "outcome_weight",
                "outcome_empire_once",
                "outcome_global_once",
                "category_empire_once",
                "category_global_once",
                "random_site_cap",
                *CATEGORIES,
                "artifact_amounts",
                "relic_ids",
                "fixed_path_examples",
                "downstream_only",
                "downstream_relic_ids",
            ]
        )
        for a, meta, total in ROOTS:
            c = DIRECT[tuple(a)]
            extra = "; ".join(
                k for k in sorted(total) if k in CATEGORIES and k not in c
            )
            later = "; ".join(
                k[6:] for k in sorted(total) if k.startswith("Relic ") and k not in c
            )
            limits = (
                meta[:5] + [""]
                if a[4] == "success"
                else [""] * 5 + [meta[0] if meta else ""]
            )
            amounts = "; ".join(
                k[10:] + " @ " + band(c[k])
                for k in sorted(c)
                if k.startswith("Artifacts ")
            )
            relics = "; ".join(
                k[6:] + " @ " + band(c[k]) for k in sorted(c) if k.startswith("Relic ")
            )
            examples = "; ".join(sorted(details[tuple(a)]))
            out.writerow(
                a
                + [
                    FILES[a[1]],
                    FILES[a[5]],
                    *limits,
                    *[band(c.get(k)) for k in CATEGORIES],
                    amounts,
                    relics,
                    examples,
                    extra,
                    later,
                ]
            )
    with (OUT / "discovery-reward-paths.csv").open(
        "w", encoding="utf-8-sig", newline=""
    ) as stream:
        out = csv.writer(stream, lineterminator="\n")
        out.writerow(
            labels
            + [
                "family",
                "effect",
                "payload",
                "fixed_factors_only",
                "conditions",
                "path",
                "effect_file",
            ]
        )
        out.writerows(LEDGER)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    extract()
