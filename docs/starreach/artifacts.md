# Relics and minor artifacts (DP50, DP51)

Tables come from `scripts/starreach/tables_relics.py` into `tables/generated/relics.json` and `artifacts.json` (skips are listed in `tables/generated/REPORT.md`). Names are ours; only mechanics and numbers come from the 4.6 files.

## Relics

`state.relics` holds, per empire, `held` (relic id and day received), the `active` triumph (`relic`, `endDay`) or `null`, and `cooldownUntil`, plus `records` (`found`, `activated`, `taken`) that `HISTORY_LOG` turns into the `relic-found`, `relic-activated` and `relic-taken` entries. `RELIC` (`relics/`) is the only writer.

The files list 68 relics (47 in `common/relics/relics.txt`, 21 in `grand_archive_relics.txt`). 58 are extracted; 10 are excluded by the 2026-12-16 scope decision (eight Astral Planes relics: celestial tear, daedalus seal, ever-spinning top, infinity root, plasmic core, time crystal, continuum, eternal throne; two Cosmic Storms relics: weather manipulator, tempest invocator). Each row has `costs` (a resource map: unity 3000 for 35, energy, minerals, food, alloys or none), `durationDays`, `cooldownDays`, `score`, `stealable`, `passive` rows (`when` predicate plus modifiers), the `active` triumph modifiers, `ops` (story ops run on activation: artifacts, income, techs, deposits, flags, random branches), the `activation` predicate and `ai_weight`. A relic with neither `active` nor `ops` is inert: passive and score only.

Sources: `archaeology` relics are granted by the `relic` op of their site chain (`elder-blade`, `mummified-crown`, `omni-ledger`, `orrery-core`, `prism-heart`, `zro-crystal`); `guardians-dragon` is the dragon trophy; every other relic is `event` and is handed over by `RELIC.grant` (`relics/holdings`) from a project, decision or later milestone. `RELIC_HOLDINGS` (`relics/holdings`) owns holdings and the records so `RELIC` and `STORY_EFFECTS` share them without a cycle.

**Passive and active effects.** `RELIC.registration` is a `MODIFIERS` source labelled "Relics": the passives of every held relic, plus the active modifier while `endDay` is in the future. Tooltips list it through `MODIFIERS.explain`. Passives whose predicate is not constant are evaluated against the holder (`OFFERS.context`). Activation runs the relic's `ops` through `STORY_EFFECTS` (see `archaeology.md`). Each relic's `score` adds to the `relics` column of the victory score.

**Activation.** `activate-relic { empire, relic }` is rejected unless the relic is held, not inert, the `activation` predicate holds, the empire is off cooldown and every resource of `costs` is in stock. It pays the costs and sets both `active.endDay` and `cooldownUntil` to the day plus 3600. The monthly step clears an expired `active`.

**AI.** `AI_RELICS.step` activates, for AI empires, the activatable relic with the highest weight when unity is at least the unity cost plus `AI_RESERVE.UNITY` (100).

**Transfer.** When a ground invasion newly occupies a colony (`ARMIES.secure`), `RELIC.capture` rolls only if that colony is the owner's core-sector capital and the owner is a regular empire (the files only seize from `default` countries). On a hit one random stealable relic of the owner moves to the occupier. If it was the owner's active relic, the owner's `active` clears; the cooldown stays. `RELIC.integrate` (subject absorption) moves every relic. Eliminated empires keep their relics, inert.

**Slain dragon.** `GUARDIANS.month` finds a guardian with no fleets left; if its type is the dragon, the regular empire with the most military ships in the guardian's home system gets the trophy.

## Minor artifacts

`minor-artifacts` is a stockpile resource capped at 2000 (`strategic_resources` `max`, not tradable, not on the market). It is paid by the `artifacts` story op of site chains (`small_artifact_reward` 50/150/250, medium 300/400/500, large 750/1000/1500 with equal odds, `archaeology_event_effects.txt:117+`); the flat 50 per stage is gone.

`artifact-action { empire, action }` runs rows of `common/artifact_actions/artifact_actions.txt` whose effects are modelled as story ops: `proclaim-faith`, `proclaim-superiority`, `celebrate-diversity`, `sell-to-collector` and the rows listed in `REPORT.md`. The seven precursor research rows (`irassian-research`, `yuht-research`, `vultaum-research`, `cybrex-research`, `league-research`, `baol-research`, `zroni-research`, 750 each, AI weight 0 in the files) start the matching `*-secrets` project and raise the `*_research_started` flag; their `potential` reads the `*_world_found` / `last_*_system` flags through the `has-flag` predicate. Display-only rows, `arcane-deciphering-locked` and the Inetian, Adakkaria research rows (Cosmic Storms) are excluded with a reason.

Actor empires (fallen, marauders, guardians, fauna, enclaves, caravaneers) were topped up to the 10000 actor stock floor in every resource, including minor artifacts, because the economy table had no cap for `minor-artifacts`. `tables_economy.stockpile_caps` now reads the 2000 max from `strategic_resources` and `ACTOR_EMPIRES.topUp` takes the smaller of the floor and the cap (M29b).

Decisions (colony scope, `decisions.json`): `museum-exhibits`, `manager-awards`, `sanctuary-exhibits`, `artifact-relays-hivemind`, `artifact-relays-machine` (100 minor artifacts, 3600 days, `@minor_artifact_decision_cost` / `_duration`), `tissue-growth-stimulants` (200 energy, 3600 days, AI weight 1), `explosive-fungifoam-housing` (500 energy, machines, AI weight 1), `machine-oracle` (200 energy, 500 unity, AI weight 1) and `yuht-cleanse-planet` (500 energy). The tissue and fungifoam decisions need `city_of_bones_completed` (raised by the city-of-bones site chain) and the oracle decision `oracle_completed` (no reachable site raises it yet, so it stays hidden). Deviations: the museum's 100-assigned-bureaucrat-jobs gate is open (no per-planet job-count predicate); `sanctuary-exhibits` has no modifier (`bio_trophies` jobs do not exist); the relay decisions keep a zero modifier as in the files; the Yuht cleanse devastation and fauna removal are not modelled (the modifier `+0.1 habitability` is). The three `baol_life_seed*` decisions are excluded (species creation).

| Action | Cost | Cooldown | Effect |
| --- | --- | --- | --- |
| proclaim-faith (devout) | 100 | 3600 days | unity grant, devout attraction +0.5 for the cooldown |
| proclaim-superiority (insular) | 100 | 3600 days | influence grant, insular attraction +0.5 |
| celebrate-diversity (not insular, not gestalt) | 100 | 3600 days | unity grant, open attraction +0.5 |
| sell-to-collector | 50 | 180 days | +500 energy (cooldown read from the `artifact_sell_cooldown` modifier of the effect) |

The AI (`AI_ARTIFACTS.step`) takes an available action when the stock is at least its cost and at least 200 (`@minor_artifact_ai_threshold`) and no ceiling resource is above its limit (influence 800 for superiority, energy 5000 for the sale).

## Grants (`GRANTS`)

`GRANTS.incomeAmount` and `GRANTS.apply` pay `add_monthly_resource_mult`-style rewards: `clamp(mult x max(income floor 10, monthly net), min, max)`. Both relics and artifact actions use it. The engine meaning is Documented (net income stands in for gross because gross is not tracked).

## Relics without a grant path (M42b scan)

49 relic rows have source `event`. A static scan (every `relic` and `to` value in `tables/generated/*.json` plus every quoted relic id in `src/model/starreach` outside `tables/`) leaves 42 with no grant path: `celestial-chart-0` to `-4`, `celestial-resonator`, `cetanas-heart`, `cfl-trophy`, `core-of-the-reckoning`, `cryo-core`, `crystallinus-diffuser`, `crystallized-singularity`, `entangled-relay`, `everchanging-stone`, `executus-compendium`, `flowmetal-alloy`, `gavel-of-the-tribunal`, `khans-throne`, `mutated-voidworm-nest`, `pox-sample`, `preservation-chamber`, `prethoryn-queen`, `propagandosphere`, `prototype-vir-core`, `pulsestone`, `pyroglyphic-codex`, `reality-perforator`, `surveyor`, `tarnished-cfl-trophy`, `the-last-baol`, `the-lost-patron`, `the-modularium`, `the-pattern-maker`, `the-rulerchip`, `tiyanki-matriarch-nerve-core`, `toxic-god`, `unbidden-warlock`, `vacuum-flower`, `vaporous-mega-orchid`, `voidspawn-myocardium`, `war-forge`, `worm-scales`. The scan is static: a relic granted through an id built at run time would show here although it is reachable. M42b made `wormhole-key` and `wormhole-key-fragment-1` to `-4` reachable: the Exakeides chain grants fragment 1 at `paragon.3105`, each vision (`paragon.3123`) swaps fragment n for n+1 and the fourth completes the key, and `paragon.3145` drops the key at the handover (`paragon_events_3.txt`, `relic-upgrade` and `relic-drop` ops over `RELIC_HOLDINGS.drop`).

## Deviations

- The fallen-empire relic of the first draft has no basis in the files and is replaced by the dragon trophy.
- The 6.67x `wg_plunder` theft factor is omitted; Starreach has only a plunder raid goal.
- The artifact reward per stage and the one-relic-per-theft rule are the closest mapping of engine-side events; the reasoning is in `plans/starreach-m15-draft.md`.
- Arcane deciphering is a tech unlock only; the research-clue rows are not modelled. Relic effects that only fire events are compiled through their follow-up events (depth 3); effects the compiler cannot express (create_fleet, create_species, pop edits, vivarium, planet modifiers) are listed under `unmapped` in `REPORT.md` and skipped.
- Uncompilable `limit` blocks inside effects default to false; tech-only limits (`has_tech_option`) take the unconditional branch.

## Generated discoveries

Chapter bundles pay artifacts only where an artifact effect exists. Unique rewards stay tied to placement-specific chapters or finales. Relics use the existing holdings ledger. Special salvage has a separate galaxy-wide claim per hull reward.
