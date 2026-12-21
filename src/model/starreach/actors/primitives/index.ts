import type { BandedClass } from "@/model/starreach/generation/systems/types"
import { BODIES } from "@/model/starreach/generation/bodies"
import { NATIVE_ACTIONS } from "@/model/starreach/actors/primitives/actions"
import { NATIVE_AWARENESS } from "@/model/starreach/actors/primitives/awareness"
import { NATIVE_PROGRESS } from "@/model/starreach/actors/primitives/progress"
import { NATIVE_SITUATIONS } from "@/model/starreach/actors/primitives/situations"
import type { CreateNativeParams, StateRef } from "@/model/starreach/actors/primitives/types"
import type { Primitive } from "@/model/starreach/actors/types"
import { SPECIES } from "@/model/starreach/species"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { SpeciesArchetype } from "@/model/starreach/tables/types"

const NATIVES = TABLES.natives()
const C = NATIVES.constants[0]
const SYSTEMS = TABLES.galaxySize().scenario[0]
const DRAW = NATIVES.draw
const AGE_INDEX = new Map(NATIVES.ages.map((age) => [age.flag, age.index]))
const MISC_GROUPS = ["basic", "special-star"]
const MISC_POOL = TABLES.systemTemplates().templates.filter((row) => MISC_GROUPS.includes(row.group)).reduce((total, row) => total + (row.usageOdds?.base ?? 0), 0)
const STANDARD = NATIVES.templates.filter((row) => row.status === "M23" && row.maxInstances === 0)
const STANDARD_BASE = STANDARD.reduce((total, row) => total + row.base, 0)
const SINGLETONS = NATIVES.templates.filter((row) => row.status === "M23" && row.maxInstances > 0)
const EXCLUDED_ARCHETYPES = new Set<SpeciesArchetype>(["machine", "robot"])
const SUBTERRANEAN_AGE = AGE_INDEX.get("industrial_age")!
const PRESAPIENT_GROUPS = 3 // create_pop_group count, pre_ftl_scripted_effects.txt:2400
const CLASSES = TABLES.planetClasses().classes
const COLONIZABLE = new Set(CLASSES.filter((row) => row.colonizable).map((row) => row.id))
const NATURAL_HABITABLE = (CLASSES as readonly BandedClass[]).filter((row) => row.colonizable && row.spawnOdds > 0 && row.minDistanceFromSun !== undefined && row.maxDistanceFromSun !== undefined).map((row) => ({ v: row.id, w: row.spawnOdds, min: row.minDistanceFromSun!, max: row.maxDistanceFromSun! }))
const REROLLABLE = new Set(CLASSES.filter((row) => !row.colonizable && !row.isStar && !row.isAsteroid && row.spawnOdds > 0 && row.id !== "gas-giant").map((row) => row.id))
const LIMITED_ORIGINS = new Set(["mechanists", "life-seeded", "ocean-paradise", "subterranean"])

function archetypeOf(state: StateRef["state"]): SpeciesArchetype {
	return STATE.rng({ state }).weightedChoice(SPECIES.archetypeWeights().filter((entry) => !EXCLUDED_ARCHETYPES.has(entry.v)))!
}

function drawAge(state: StateRef["state"]): number {
	const rng = STATE.rng({ state })
	const late = rng.random() * (DRAW.pickEarly + DRAW.pickLate) >= DRAW.pickEarly
	const row = rng.weightedChoice((late ? DRAW.late : DRAW.early).map((entry) => ({ v: entry.age, w: entry.weight })))!
	return AGE_INDEX.get(row)!
}

function drawOrigin(state: StateRef["state"], taken: Set<string>): string {
	const options = NATIVES.origins.filter((row) => !taken.has(row.id)).map((row) => ({ v: row.id, w: row.weight }))
	return STATE.rng({ state }).weightedChoice(options)!
}

function create({ state, system, body, kind, template, hive }: CreateNativeParams, taken: Set<string>): Primitive {
	const rng = STATE.rng({ state })
	const text = TABLES.speciesText()
	const origin = kind === "pre-ftl" ? drawOrigin(state, taken) : "default"
	if (LIMITED_ORIGINS.has(origin)) taken.add(origin)
	const age = kind === "pre-ftl" ? (origin === "subterranean" ? SUBTERRANEAN_AGE : drawAge(state)) : 0
	const species = SPECIES.roll({ rng, archetype: archetypeOf(state), extraPoints: 0, drawbacks: true })
	species.idealClass = state.worlds.bodies.classId[body]!
	const earlySpace = age === NATIVES.ages.length - 1
	const entry: Primitive = {
		id: state.actors.primitives.length,
		system,
		body,
		name: rng.choice(text.prefixes) + rng.choice(text.suffixes),
		kind,
		template,
		origin,
		age,
		progress: kind === "pre-ftl" ? rng.randint(0, earlySpace ? C.initialProgressMaxEarlySpace : C.initialProgressMax) : 0,
		modifier: "none",
		modifierMonths: 0,
		awareness: 0,
		pops: kind === "pre-sapient" ? PRESAPIENT_GROUPS * C.popGroupSize : NATIVES.ages[age]!.pops,
		species,
		posts: [],
		situations: [],
		status: "native",
		owner: -1,
		enlightened: -1,
		cooldown: 0,
		pulseCooldown: 0,
		disarmed: false,
	}
	if (hive) entry.species.name = `${entry.species.name} Swarm`
	const names = new Set([...state.species, ...state.actors.primitives.map((other) => other.species)].map((species) => species.name))
	const stem = entry.species.name
	for (let suffix = 2; names.has(entry.species.name); suffix++) entry.species.name = `${stem} ${suffix}`
	state.actors.primitives.push(entry)
	return entry
}

function habitableBody({ state, system }: { state: StateRef["state"]; system: number }): number {
	return BODIES.ofSystem({ state, system }).find((body) => !BODIES.isStar({ state, body }) && COLONIZABLE.has(state.worlds.bodies.classId[body]!)) ?? -1
}

function bandPool({ state, body }: { state: StateRef["state"]; body: number }): { v: string; w: number }[] {
	const orbit = state.worlds.bodies.orbit[body]!
	return NATURAL_HABITABLE.filter((row) => orbit >= row.min && orbit <= row.max)
}

function rerollableBody({ state, system }: { state: StateRef["state"]; system: number }): number {
	return BODIES.ofSystem({ state, system }).find((body) => !BODIES.isStar({ state, body }) && state.worlds.bodies.parent[body]! < 0 && REROLLABLE.has(state.worlds.bodies.classId[body]!) && bandPool({ state, body }).length > 0) ?? -1
}

function homeBody({ state, system }: { state: StateRef["state"]; system: number }): number {
	const found = habitableBody({ state, system })
	if (found >= 0) return found
	const body = rerollableBody({ state, system })
	if (body >= 0) state.worlds.bodies.classId[body] = STATE.rng({ state }).weightedChoice(bandPool({ state, body }))!
	return body
}

function eligible({ state }: StateRef): number[] {
	const found: number[] = []
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (state.galaxy.systemOwner[system] === -1 && (habitableBody({ state, system }) >= 0 || rerollableBody({ state, system }) >= 0) && !state.actors.primitives.some((entry) => entry.system === system)) found.push(system)
	}
	return found
}

function place({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const taken = new Set<string>()
	const hiveShare = STANDARD.filter((row) => row.population === "hive").reduce((total, row) => total + row.base, 0) / STANDARD_BASE
	const chance = (SYSTEMS.primitiveOdds * STANDARD_BASE) / (STANDARD_BASE + MISC_POOL)
	const pool = rng.shuffle(eligible({ state }))
	for (const row of SINGLETONS) {
		const system = pool.pop()
		if (system === undefined) break
		create({ state, system, body: homeBody({ state, system }), kind: "pre-ftl", template: row.id, hive: row.population === "hive" }, taken)
	}
	const sapient = Math.min(1, (SYSTEMS.primitiveOdds * C.presapientChancePercent) / 100)
	for (const system of pool) {
		if (rng.random() < chance) {
			const hive = rng.random() < hiveShare
			create({ state, system, body: homeBody({ state, system }), kind: "pre-ftl", template: STANDARD.find((row) => (row.population === "hive") === hive)!.id, hive }, taken)
			continue
		}
		const body = habitableBody({ state, system })
		if (body >= 0 && rng.random() < sapient) create({ state, system, body, kind: "pre-sapient", template: "pre-sapient", hive: false }, taken)
	}
}

function month({ state }: StateRef): void {
	NATIVE_AWARENESS.month({ state })
	NATIVE_PROGRESS.month({ state })
	NATIVE_ACTIONS.month({ state })
	NATIVE_SITUATIONS.month({ state })
}

export const PRIMITIVES = { place, month, validate: NATIVE_ACTIONS.validate, apply: NATIVE_ACTIONS.apply }
