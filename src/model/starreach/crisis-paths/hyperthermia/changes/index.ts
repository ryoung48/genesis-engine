import { FLAGS } from "@/model/starreach/flags"
import type { BodyRef, ChangeRef, CrucibleOrbitsRef, DevastationRef, NearestRef, StarRef, StateRef, SystemRef } from "@/model/starreach/crisis-paths/hyperthermia/changes/types"
import { HYPER_GLOBAL_FLAGS } from "@/model/starreach/crisis-paths/hyperthermia/global-flags"
import { OBJECTIVES } from "@/model/starreach/crisis-paths/objectives"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { PLANET_FEATURES } from "@/model/starreach/generation/features"
import { RELIC_HOLDINGS } from "@/model/starreach/relics/holdings"
import { TABLES } from "@/model/starreach/tables"
import { WORLD_BODIES } from "@/model/starreach/world-change/bodies"
import { WORLD_BYPASSES } from "@/model/starreach/world-change/bypasses"
import { WORLD_LANES } from "@/model/starreach/world-change/lanes"
import { WORLD_SYSTEMS } from "@/model/starreach/world-change/systems"
import { WORLDS } from "@/model/starreach/worlds"

const MIN_RADIUS = 10 // common/scripted_variables/09_scripted_variables_infernals.txt:42 @galactic_crucible_min_radius
const MAX_RADIUS = 75 // :43 @galactic_crucible_max_radius
const CORE_TEMPLATE = "hyperthermia" // solar_system_initializers/infernals_system_initializers.txt:333 hyperthermia_system
const CORE_DISTANCE = 25 // scripted_effects/infernals_effects.txt:7-8 min_distance >= 25, max_distance <= 25
const CORE_ANGLES = [210, 270, 330, 30, 90, 150] // infernals_effects.txt:9-10 and the five spawn_system blocks after it, in the order of hyperthermia_system1..6
const WORMHOLE_NODES = [1, 3, 5] // infernals_effects.txt:123-141 hyperthermia_system2, 4, 6 (zero-based indices of the six)
const LANE_NODES = [0, 2, 4] // events/infernals_crisis_events.txt:396-402 hyperthermia_system1, 3, 5
const SYSTEMS_SPAWNED = "Hyperthermia_Systems_Spawned" // infernals_crisis_events.txt:219
const PORTALS_SPAWNED = "Hyperthermia_portals_spawned" // infernals_effects.txt:122
const LANES_SPAWNED = "Hyperthermia_lanes_spawned" // infernals_crisis_events.txt:396
const WORMHOLE = "entropy_wormhole" // infernals_effects.txt:118
const RED_DWARF = "m" // common/defines/00_defines.txt:1741 ENTROPY_COUNDUITS_TERRAFORM_STAR_CLASS sc_m
const RED_GIANT = "red-giant" // infernals_effects.txt:183 sc_m_giant
const RED_STAR_BODIES = new Set(["star-m", "star-red-giant", "black-hole"]) // infernals_effects.txt:166-168 NOR pc_black_hole, pc_m_star, pc_m_giant_star
const GIANT_BODY = "star-red-giant" // infernals_effects.txt:182 pc_m_giant_star
const VOLCANIC = "volcanic" // infernals_effects.txt:206 pc_volcanic
const VOLCANIC_DEPOSITS = ["volcanic-mineral-layers", "volcanic-stable-plateaus"] // infernals_effects.txt:213-214
const MACHINE_WORLD = "ai-world" // renames.py pc_ai
const BROKEN = "broken" // 00_scripted_effects.txt:4995 pc_broken
const BROKEN_DEPOSITS = ["living-metal-deposit", "minerals-3", "energy-3"] // 00_scripted_effects.txt:5001-5003
const CITY_CLASSES = new Set(["ecumenopolis"]) // infernals_effects.txt:203 NOT pc_city
const ARTIFICIAL = new Set(["habitat", "ring-segment", "ring-shattered-habitable", "ring-tech", "ring-tech-damaged", "ring-seam", "ring-seam-damaged", "cybrex", "cosmogenesis-world"]) // planet_classes/00_planet_classes.txt is_artificial_planet (lines 1027, 1403, 1463, 1488, 1514, 1540, 1571, 1616, 1658)
const DAYS_PER_YEAR = PROGRESSION.DAYS_PER_YEAR
const PERK = "galactic-hyperthermia"
const ORGANIC = "biological" // events/infernals_crisis_events.txt:1095 trait_organic: the species archetype of every non-machine, non-robot species
const INFERNAL = "infernal" // trait_infernal and the species class the model reads for is_infernal_empire
const RESEARCH_DEPOSITS: [string, number][] = [["physics-3", 5], ["physics-4", 5], ["physics-6", 4], ["physics-8", 3], ["dark-matter-deposit-1", 1]] // infernals_effects.txt:526-532 hyperthermia_deposit_effect
const ENERGY_DEPOSITS: [string, number][] = [["energy-2", 2], ["energy-3", 2], ["energy-4", 1], ["energy-6", 1]] // :534-539
const FIRESTORM_PERK = "menace_perk:menp_hyperthermia_flames" // infernals_crisis_events.txt:1551
const FIRESTORM_OBJECTIVE = "crisobj-planet-firestorm" // :1555
const FIRESTORM_COOLDOWN = 1080 // :1558 set_timed_carrier_flag days
const CRYSTALLIZED_SINGULARITY = "crystallized-singularity" // infernals_crisis_events.txt:1146 r_crystallized_singularity
const CREATE_RED_STARS = "crisobj-create-red-stars" // :1429 crisobj_create_red_stars

function ofSystem({ state, system }: SystemRef): number[] {
	return BODIES.ofSystem({ state, system })
}

function starBody({ state, system }: SystemRef): number {
	return ofSystem({ state, system }).find((body) => state.worlds.bodies.primaryStar[body] === 1) ?? -1
}

function removeCrucibleOrbits({ state, system }: CrucibleOrbitsRef): void { // megastructures/22_galactic_crucible.txt:101-119 on_build_complete: every non-star planet in the band is removed with its moons (08_scripted_triggers_infernals.txt:81-99)
	const { bodies } = state.worlds
	for (const body of BODIES.ofSystem({ state, system })) {
		if (bodies.parent[body]! >= 0 || BODIES.isStar({ state, body })) continue
		if (bodies.orbit[body]! >= MIN_RADIUS && bodies.orbit[body]! <= MAX_RADIUS) WORLD_BODIES.remove({ state, body })
	}
}

function survey({ state, record, system }: StarRef): void {
	const { knowledge, galaxy } = state
	knowledge.surveyed[record.empire * galaxy.systemCount + system] = 1
}

function spawnCoreSystems({ state, record }: ChangeRef): void { // scripted_effects/infernals_effects.txt:3-113 spawn_hyperthermia_systems (events/infernals_crisis_events.txt:224, option a of infernals.1015)
	if (HYPER_GLOBAL_FLAGS.has({ state, flag: SYSTEMS_SPAWNED })) return
	HYPER_GLOBAL_FLAGS.raise({ state, empire: record.empire, flag: SYSTEMS_SPAWNED })
	for (const angle of CORE_ANGLES) {
		const { system } = WORLD_SYSTEMS.spawn({ state, origin: "center", initializer: CORE_TEMPLATE, hyperlane: false, distance: { min: CORE_DISTANCE, max: CORE_DISTANCE }, orientation: { min: angle, max: angle } })
		record.hyper.core.push({ system, conduit: false })
		survey({ state, record, system })
	}
	for (let index = 0; index < record.hyper.core.length; index++) WORLD_LANES.add({ state, a: record.hyper.core[index]!.system, b: record.hyper.core[(index + 1) % record.hyper.core.length]!.system }) // :90-111 add_hyperlane 1-2 ... 6-1
}

function crucibleSystem({ state, record }: ChangeRef): number {
	const site = state.megastructures.sites.find((entry) => entry.empire === record.empire && entry.stage.startsWith("galactic-crucible"))
	return site === undefined ? -1 : site.system
}

function spawnCoreWormholes({ state, record }: ChangeRef): void { // infernals_effects.txt:115-143 spawn_hyperthermia_wormholes (events/infernals_crisis_events.txt:345, infernals.1030); the survey of the six systems is the event's own every_system block (:353-359)
	for (const core of record.hyper.core) survey({ state, record, system: core.system })
	const nexus = crucibleSystem({ state, record })
	if (nexus < 0) return
	WORLD_BYPASSES.spawnNatural({ state, system: nexus, bypassType: WORMHOLE })
	if (HYPER_GLOBAL_FLAGS.has({ state, flag: PORTALS_SPAWNED })) return
	HYPER_GLOBAL_FLAGS.raise({ state, empire: record.empire, flag: PORTALS_SPAWNED })
	for (const index of WORMHOLE_NODES) {
		const core = record.hyper.core[index]
		if (core !== undefined) WORLD_BYPASSES.spawnNatural({ state, system: core.system, bypassType: WORMHOLE })
	}
}

function nearestFree({ state, system, taken }: NearestRef): number {
	const { positions, systemCount } = state.galaxy
	let best = -1
	let bestDistance = Number.POSITIVE_INFINITY
	for (let other = 0; other < systemCount; other++) {
		if (taken.has(other) || other === system || WORLD_LANES.has({ state, a: system, b: other })) continue
		const distance = Math.hypot(positions[other * 2]! - positions[system * 2]!, positions[other * 2 + 1]! - positions[system * 2 + 1]!)
		if (distance < bestDistance) {
			best = other
			bestDistance = distance
		}
	}
	return best
}

function spawnCoreLanes({ state, record }: ChangeRef): void { // infernals_effects.txt:145-157 spawn_hyperthermia_lanes (events/infernals_crisis_events.txt:396-402, infernals.1035): three calls, one per entrance, behind one global flag
	if (HYPER_GLOBAL_FLAGS.has({ state, flag: LANES_SPAWNED })) return
	HYPER_GLOBAL_FLAGS.raise({ state, empire: record.empire, flag: LANES_SPAWNED })
	const taken = new Set(record.hyper.core.map((core) => core.system))
	for (const index of LANE_NODES) {
		const core = record.hyper.core[index]
		if (core === undefined) continue
		const neighbor = nearestFree({ state, system: core.system, taken })
		if (neighbor < 0) continue
		WORLD_LANES.add({ state, a: core.system, b: neighbor })
		taken.add(neighbor)
	}
}

function weighted({ state, key, rows }: { state: StateRef["state"]; key: string; rows: [string, number][] }): string {
	return EVENT_ROLLS.rng({ state, key }).weightedChoice(rows.map(([id, weight]) => ({ v: id, w: weight })))!
}

function hasResearchDeposit({ state, body }: BodyRef): boolean {
	const rows = new Map(TABLES.deposits().deposits.map((row) => [row.id, row]))
	return state.worlds.deposits.deposits[body]!.some((id) => rows.get(id)?.station === "research")
}

function igniteConduitStar({ state, record, system }: StarRef): void { // events/infernals_crisis_events.txt:1414-1500 infernals.2001 and 2002: the star becomes a red star (defines ENTROPY_COUNDUITS_TERRAFORM_STAR_CLASS), the owner completes the objective, the star gets a deposit (hyperthermia_deposit_effect) and the flag gh_crisis_star
	WORLD_BODIES.setStarClass({ state, system, starClass: RED_DWARF })
	OBJECTIVES.complete({ state, record, id: CREATE_RED_STARS, times: 1 })
	const star = starBody({ state, system })
	if (star < 0) return
	const research = hasResearchDeposit({ state, body: star })
	DEPOSITS.add({ deposits: state.worlds.deposits, body: star, id: weighted({ state, key: `hyperthermia:deposit:${state.day}:${system}`, rows: research ? RESEARCH_DEPOSITS : ENERGY_DEPOSITS }) })
	if (!record.hyper.crisisStars.includes(system)) record.hyper.crisisStars.push(system)
	record.hyper.ignited += 1
}

function destroyFirestormPlanet({ state, record, colony }: DevastationRef): void { // events/infernals_crisis_events.txt:1540-1600 infernals.2005: a planet bombarded to devastation 100 under the firestorm stance by a holder of the flames perk completes the objective once per 1080 days (the event destroys nothing)
	if (FLAGS.value({ state, empire: record.empire, flag: FIRESTORM_PERK }) === 0) return
	const last = record.hyper.firestorm[colony]
	if (last !== undefined && state.day - last < FIRESTORM_COOLDOWN) return
	record.hyper.firestorm[colony] = state.day
	OBJECTIVES.complete({ state, record, id: FIRESTORM_OBJECTIVE, times: 1 })
}

function isInfernalHolder({ state, empire }: { state: StateRef["state"]; empire: number }): boolean {
	return state.species[empire]?.speciesClass === INFERNAL || (state.traditions[empire]?.perks.includes(PERK) ?? false)
}

function toRedGiants({ state }: StateRef): void { // infernals_effects.txt:160-186
	const { bodies, systems } = state.worlds
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		let changed = false
		for (const body of ofSystem({ state, system })) {
			if (!BODIES.isStar({ state, body }) || RED_STAR_BODIES.has(bodies.classId[body]!)) continue
			bodies.classId[body] = GIANT_BODY
			changed = true
		}
		if (changed && systems.starClass[system] !== "black-hole") systems.starClass[system] = RED_GIANT
	}
}

function destroyMachineWorlds({ state }: StateRef): void { // infernals_effects.txt:188-195 with destroy_machine_world (00_scripted_effects.txt:4958-5006): the colony is destroyed and the planet becomes a broken world with living metal, minerals and energy deposits
	const { bodies, deposits } = state.worlds
	for (let body = 0; body < bodies.count; body++) {
		if (bodies.classId[body] !== MACHINE_WORLD) continue
		for (const colony of state.colonies) if (colony.body === body) PLANET_EFFECTS.destroyColony({ state, colony })
		WORLDS.changeClass({ state, body, to: BROKEN, clearBlockers: true, rerollDeposits: false })
		DEPOSITS.clear({ deposits, body })
		for (const id of BROKEN_DEPOSITS) DEPOSITS.add({ deposits, body, id })
	}
}

function toVolcanic({ state }: StateRef): void { // infernals_effects.txt:201-217
	const { bodies } = state.worlds
	const colonizable = new Set(TABLES.planetClasses().classes.filter((row) => row.colonizable).map((row) => row.id))
	for (let body = 0; body < bodies.count; body++) {
		const classId = bodies.classId[body]!
		const colonized = state.colonies.some((colony) => colony.body === body)
		if (!(colonizable.has(classId) || colonized) || CITY_CLASSES.has(classId) || ARTIFICIAL.has(classId) || classId === "removed") continue
		WORLDS.changeClass({ state, body, to: VOLCANIC, clearBlockers: false, rerollDeposits: true })
		state.worlds.features.features[body] = PLANET_FEATURES.rollOne({ contents: state.worlds, deposits: state.worlds.deposits, body, rng: EVENT_ROLLS.rng({ state, key: `hyperthermia:features:${state.day}:${body}` }) })
		for (const id of VOLCANIC_DEPOSITS) DEPOSITS.add({ deposits: state.worlds.deposits, body, id })
	}
}

function destroyColonies({ state }: StateRef): number { // infernals_effects.txt:218-240: colonies of every empire that is neither infernal nor the perk holder lose their buildings and are destroyed
	let lost = 0
	for (const colony of state.colonies) {
		if (isInfernalHolder({ state, empire: colony.empire })) continue
		if (colony.groups.every((group) => group.count === 0) && colony.buildings.length === 0) continue
		PLANET_EFFECTS.destroyColony({ state, colony })
		lost += 1
	}
	return lost
}

function applyGalaxyEffect({ state, record }: ChangeRef): void { // scripted_effects/infernals_effects.txt:159-241 hyperthermia_galaxy_effect (events/infernals_crisis_events.txt:1102, infernals.1055)
	toRedGiants({ state })
	destroyMachineWorlds({ state })
	toVolcanic({ state })
	record.hyper.lost += destroyColonies({ state })
}

function convertSpecies({ state, record }: ChangeRef): void { // events/infernals_crisis_events.txt:1094-1099 infernals.1055: the owner's main species trades trait_organic for trait_infernal
	const species = state.species[record.empire]
	if (species === undefined || species.archetype !== ORGANIC || species.traits.includes(INFERNAL)) return
	species.traits.push(INFERNAL)
	species.speciesClass = INFERNAL
}

function grantRelic({ state, record }: ChangeRef): void {
	RELIC_HOLDINGS.give({ state, empire: record.empire, relic: CRYSTALLIZED_SINGULARITY })
}

function declareVictory({ state, record }: ChangeRef): void { // infernals_crisis_events.txt:1130 win = yes
	if (state.score.winner !== null) return
	const row = state.score.latest.find((entry) => entry.empire === record.empire)
	state.score.winner = { empire: record.empire, years: state.day / DAYS_PER_YEAR, score: row?.total ?? 0, crisis: "active" }
}

export const HYPERTHERMIA_CHANGES = { declareVictory, removeCrucibleOrbits, spawnCoreSystems, spawnCoreWormholes, spawnCoreLanes, igniteConduitStar, destroyFirestormPlanet, applyGalaxyEffect, convertSpecies, grantRelic }
