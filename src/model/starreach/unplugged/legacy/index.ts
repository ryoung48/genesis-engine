import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { TABLES } from "@/model/starreach/tables"
import type { SpecialBodyOps } from "@/model/starreach/tables/types"
import type { SurveyedParams } from "@/model/starreach/events/types"
import type { LegacyEntry, StateRef } from "@/model/starreach/unplugged/types"
import type { BodyRef, FindParams, FleetMixParams, OriginParams, PlaceParams, RegisterParams, RollParams, RngRef, SurveyParams, SystemRef } from "@/model/starreach/unplugged/legacy/types"
import { WORLD_LANES } from "@/model/starreach/world-change/lanes"
import { WORLD_SYSTEMS } from "@/model/starreach/world-change/systems"

const TABLE = TABLES.extremeFrontiers()
const CONSTANTS = TABLE.unplugged.constants[0]
const LEGACY = TABLE.unplugged.legacy
const CATEGORIES = new Map(TABLE.categories.map((row) => [row.id, row]))
const DEPOSIT_IDS = new Set(TABLES.deposits().deposits.map((row) => row.id))
const SPECIAL_TEMPLATES = new Set(TABLES.specialSystems().templates.map((row) => row.id))
const OPS_BLANK: SpecialBodyOps = { clearDeposits: false, deposits: [], randomDeposits: 0, flags: [], modifiers: [], anomaly: "", anomalyLevel: 0, noAnomaly: false, target: "" }
const [MAKERS_UNPLUGGED, TAKEN, CREATORS, MAKERS] = CONSTANTS.categories as [string, string, string, string]
const TAKEN_PROJECT = "machine-legacy-taken-unplugged"
const CREATORS_PROJECT = "machine-legacy-creators-unplugged"
const TOMB_CLASS = CONSTANTS.tombClass
const NO_BODY = -1
const MAX_BACKUPS = 16
const BACKUP_CHOICES = LEGACY.backupInitializers.map((initializer) => ({ v: initializer, w: 1 }))
const RING_ORDER = [1, 2, 3]

function isUnplugged({ state, empire }: StateRef & { empire: number }): boolean {
	return state.empireTypes[empire]?.origin === CONSTANTS.origin
}

function unpluggedEmpires({ state }: StateRef): number[] {
	return Array.from(state.galaxy.homes, (_, empire) => empire).filter((empire) => state.empireTypes[empire] !== undefined && isUnplugged({ state, empire }))
}

function entryOf({ state, system }: SystemRef): LegacyEntry | undefined {
	return state.unplugged.region.find((entry) => entry.system === system)
}

function register({ state, system, unique, core }: RegisterParams): LegacyEntry {
	const known = entryOf({ state, system })
	if (known !== undefined) return known
	const created: LegacyEntry = { system, rings: [], unique, core }
	state.unplugged.region.push(created)
	return created
}

function neighbors({ state, system }: SystemRef): Int32Array {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return laneAdjList.subarray(laneAdjOffset[system]!, laneAdjOffset[system + 1]!)
}

function owned({ state, system }: SystemRef): boolean {
	return state.galaxy.systemOwner[system]! >= 0
}

function steps({ state, system }: SystemRef): Map<number, number> {
	const found = new Map<number, number>([[system, 0]])
	const queue = [system]
	for (let index = 0; index < queue.length; index++) {
		const current = queue[index]!
		if (found.get(current)! >= LEGACY.coreWeights.ownNear.max) continue
		for (const next of neighbors({ state, system: current })) {
			if (found.has(next)) continue
			found.set(next, found.get(current)! + 1)
			queue.push(next)
		}
	}
	return found
}

function coreWeights({ state }: StateRef): { v: number; w: number }[] {
	const weights = LEGACY.coreWeights
	const own = new Set<number>()
	const other = new Set<number>()
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		const owner = state.galaxy.systemOwner[system]!
		if (owner < 0) continue
		const mine = isUnplugged({ state, empire: owner })
		for (const [reached, hops] of steps({ state, system })) {
			if (mine && hops >= weights.ownNear.min && hops <= weights.ownNear.max) own.add(reached)
			if (!mine && hops >= weights.otherNear.min && hops <= weights.otherNear.max) other.add(reached)
		}
	}
	const found: { v: number; w: number }[] = []
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (owned({ state, system }) || SPECIAL_TEMPLATES.has(state.worlds.systems.template[system]!)) continue
		let weight = weights.base
		if (own.has(system)) weight *= weights.ownNear.factor
		if (other.has(system)) weight *= weights.otherNear.factor
		if (neighbors({ state, system }).length > weights.crowded.above) weight *= weights.crowded.factor
		found.push({ v: system, w: weight })
	}
	return found
}

function link({ state, a, b }: { state: StateRef["state"]; a: number; b: number }): void {
	WORLD_LANES.add({ state, a, b })
}

function spawnCore({ state, rng }: RngRef): void {
	const origins = coreWeights({ state })
	if (origins.length === 0) return
	const origin = rng.weightedChoice(origins)!
	const arc = LEGACY.coreArcs[rng.randint(0, LEGACY.coreArcs.length - 1)]!
	const core = WORLD_SYSTEMS.spawn({ state, origin, initializer: LEGACY.coreInitializer, hyperlane: false, distance: { min: LEGACY.coreDistance, max: LEGACY.coreDistance }, orientation: { min: arc.min, max: arc.max } })
	register({ state, system: core.system, unique: true, core: true })
	state.unplugged.core = core.system
	const peripheries = LEGACY.peripheryAngles.map((angle) => WORLD_SYSTEMS.spawn({ state, origin: core.system, initializer: LEGACY.peripheryInitializer, hyperlane: false, distance: { min: LEGACY.peripheryDistance, max: LEGACY.peripheryDistance }, orientation: { min: angle, max: angle } }).system)
	for (const system of peripheries) {
		register({ state, system, unique: true, core: true })
		link({ state, a: core.system, b: system })
	}
	link({ state, a: peripheries[0]!, b: peripheries[1]! })
	link({ state, a: peripheries[1]!, b: peripheries[2]! })
	link({ state, a: peripheries[2]!, b: peripheries[0]! })
	link({ state, a: peripheries[arc.connect - 1]!, b: origin })
	state.unplugged.coreBody = BODIES.ofSystem({ state, system: core.system }).find((body) => state.worlds.systems.specialOps[body]?.target === "origin_unplugged_machine_legacy_core_planet") ?? NO_BODY
}

function flagHomeNeighbors({ state }: StateRef): void {
	for (const empire of unpluggedEmpires({ state })) {
		for (const system of neighbors({ state, system: state.galaxy.homes[empire]! })) {
			if (owned({ state, system })) continue
			const entry = register({ state, system, unique: false, core: false })
			if (!entry.rings.includes(RING_ORDER[2]!)) entry.rings.push(RING_ORDER[2]!)
		}
	}
}

function expand({ state }: StateRef): void {
	const sources = [(entry: LegacyEntry) => entry.core, (entry: LegacyEntry) => entry.rings.includes(RING_ORDER[0]!), (entry: LegacyEntry) => entry.rings.includes(RING_ORDER[1]!)]
	for (const [index, isSource] of sources.entries()) {
		const ring = RING_ORDER[index]!
		const fresh: number[] = []
		for (let system = 0; system < state.galaxy.systemCount; system++) {
			if (owned({ state, system }) || entryOf({ state, system }) !== undefined) continue
			if (neighbors({ state, system }).some((next) => { const entry = entryOf({ state, system: next }); return entry !== undefined && isSource(entry) })) fresh.push(system)
		}
		for (const system of fresh) register({ state, system, unique: false, core: false }).rings.push(ring)
	}
}

function carrierBodies({ state, system }: SystemRef): number[] {
	return BODIES.ofSystem({ state, system }).filter((body) => state.worlds.systems.specialOps[body]?.flags.includes(LEGACY.carrierFlag) === true)
}

function addTomb({ state, system }: SystemRef): void {
	const carriers = carrierBodies({ state, system })
	state.unplugged.carriers.push(...carriers)
	if (!state.unplugged.tombs.includes(system)) state.unplugged.tombs.push(system)
}

function place({ state, initializer, ring, rng }: PlaceParams): void {
	const candidates = state.unplugged.region.filter((entry) => entry.rings.includes(ring) && !owned({ state, system: entry.system }))
	if (candidates.length === 0) return
	const origin = candidates[rng.randint(0, candidates.length - 1)]!.system
	const created = WORLD_SYSTEMS.spawn({ state, origin, initializer, hyperlane: true, distance: LEGACY.specialDistance })
	link({ state, a: origin, b: created.system })
	register({ state, system: created.system, unique: true, core: false })
	addTomb({ state, system: created.system })
	expand({ state })
}

function markNaturalTombs({ state }: StateRef): void {
	for (const entry of state.unplugged.region) {
		if (entry.unique || SPECIAL_TEMPLATES.has(state.worlds.systems.template[entry.system]!)) continue
		const bodies = BODIES.ofSystem({ state, system: entry.system }).filter((body) => state.worlds.bodies.classId[body] === TOMB_CLASS && state.worlds.systems.specialOps[body]?.anomaly === undefined)
		if (bodies.length === 0) continue
		for (const body of bodies) {
			state.worlds.systems.specialOps[body] = { ...OPS_BLANK, noAnomaly: true }
			state.unplugged.carriers.push(body)
		}
		if (!state.unplugged.tombs.includes(entry.system)) state.unplugged.tombs.push(entry.system)
	}
}

function backupWeights({ state }: StateRef): { v: number; w: number }[] {
	const factors = CONSTANTS.ringWeights
	return state.unplugged.region.map((entry) => ({ v: entry.system, w: entry.rings.reduce((weight, ring) => weight * factors[ring - 1]!, 1) }))
}

function backups({ state, rng }: RngRef): void {
	for (let attempt = 0; attempt < MAX_BACKUPS && state.unplugged.tombs.length < CONSTANTS.tombSystems; attempt++) {
		const origin = rng.weightedChoice(backupWeights({ state }))
		if (origin === undefined) return
		const initializer = rng.weightedChoice(BACKUP_CHOICES)!
		const created = WORLD_SYSTEMS.spawn({ state, origin, initializer, hyperlane: true, distance: LEGACY.backupDistance })
		link({ state, a: origin, b: created.system })
		register({ state, system: created.system, unique: true, core: false })
		addTomb({ state, system: created.system })
	}
}

function claim({ state, rng }: RngRef): number {
	const { tombs } = state.unplugged
	if (tombs.length === 0) backups({ state, rng })
	if (tombs.length === 0) return NO_BODY
	const system = tombs.splice(rng.randint(0, tombs.length - 1), 1)[0]!
	return carrierBodies({ state, system })[0] ?? state.unplugged.carriers.find((body) => state.worlds.bodies.system[body] === system) ?? NO_BODY
}

function find({ state, rng, local }: FindParams): number {
	const body = claim({ state, rng })
	if (body === NO_BODY) return NO_BODY
	if (local === "maker") state.unplugged.targets.maker = body
	else if (local === "taken") state.unplugged.targets.taken = body
	else if (local === "creators") state.unplugged.targets.creators = body
	return body
}

function target({ state, body, category }: BodyRef & { category: string }): void {
	state.worlds.systems.specialOps[body] = { ...OPS_BLANK, anomaly: category, anomalyLevel: CATEGORIES.get(category)!.level, flags: [LEGACY.carrierFlag], noAnomaly: false }
}

function levelOf({ rng, rolls }: RollParams): number {
	return rng.weightedChoice(rolls.map(([weight, level]) => ({ v: level, w: weight })))!
}

function fleetMix({ level }: Pick<FleetMixParams, "level">): { design: string; count: number }[] {
	const { fleet, designs } = LEGACY
	const scaled = Math.ceil(level * fleet.difficultyMult)
	const counts: [string, number][] = [
		[designs.corvette, Math.min(fleet.corvetteCap, scaled)],
		[designs.destroyer, Math.floor(scaled / fleet.destroyerEvery)],
		[designs.cruiser, Math.floor(scaled / fleet.cruiserEvery)],
		[designs.battleship, Math.floor(scaled / fleet.battleshipEvery)],
	]
	return counts.filter(([, count]) => count > 0).map(([design, count]) => ({ design, count }))
}

function guard({ state, system, level }: FleetMixParams): void {
	const mix = fleetMix({ level })
	if (mix.length > 0) FAUNA_SPAWN.mix({ state, system, country: LEGACY.countries.assimilator, mix, wanders: false })
}

function borderLevel({ state, rng, system }: OriginParams): number {
	const entry = entryOf({ state, system })!
	const row = [...LEGACY.borderRolls].sort((a, b) => b.ring - a.ring).find((candidate) => entry.rings.includes(candidate.ring))
	return row === undefined ? LEGACY.otherBorderLevel : levelOf({ rng, rolls: row.rolls })
}

function sentinel({ state }: StateRef): void {
	if (state.unplugged.core < 0) return
	FAUNA_SPAWN.mix({ state, system: state.unplugged.core, country: LEGACY.countries.sentinel, mix: [{ design: LEGACY.designs.sentinel, count: 1 }], wanders: false })
}

function peripheryGuards({ state, rng }: RngRef): void {
	for (const entry of state.unplugged.region.filter((candidate) => candidate.core && candidate.system !== state.unplugged.core)) guard({ state, system: entry.system, level: levelOf({ rng, rolls: LEGACY.peripheryRolls }) })
}

function populate({ state, rng }: RngRef): void {
	for (const entry of state.unplugged.region.filter((candidate) => !candidate.unique)) guard({ state, system: entry.system, level: borderLevel({ state, rng, system: entry.system }) })
	const { targets } = state.unplugged
	for (const [body, level] of [[targets.maker, LEGACY.makerLevel], [targets.taken, LEGACY.takenLevel]] as [number, number][]) if (body !== NO_BODY) guard({ state, system: state.worlds.bodies.system[body]!, level })
	for (const home of state.unplugged.homeworlds) guard({ state, system: state.worlds.bodies.system[home.body]!, level: LEGACY.unpluggedLevel })
	for (const entry of state.unplugged.region.filter((candidate) => !candidate.unique)) {
		const natives = state.actors.primitives.filter((native) => native.system === entry.system && native.kind === "pre-ftl" && native.status === "native")
		for (let index = 0; index < natives.length; index++) guard({ state, system: entry.system, level: LEGACY.preFtlLevel })
	}
	peripheryGuards({ state, rng })
	sentinel({ state })
}

function addKnown({ state, body, ids }: BodyRef & { ids: string[] }): void {
	for (const id of ids) if (DEPOSIT_IDS.has(id)) DEPOSITS.add({ deposits: state.worlds.deposits, body, id })
}

function stock({ state, rng }: RngRef): void {
	const { targets } = state.unplugged
	if (targets.maker !== NO_BODY) addKnown({ state, body: targets.maker, ids: [LEGACY.makerDeposit] })
	if (targets.creators === NO_BODY) return
	DEPOSITS.clear({ deposits: state.worlds.deposits, body: targets.creators })
	addKnown({ state, body: targets.creators, ids: LEGACY.creatorsDeposits[rng.randint(0, LEGACY.creatorsDeposits.length - 1)]! })
}

function create({ state }: StateRef): void {
	if (state.unplugged.created) return
	state.unplugged.created = true
	const rng = EVENT_ROLLS.rng({ state, key: "unplugged:legacy" })
	spawnCore({ state, rng })
	flagHomeNeighbors({ state })
	expand({ state })
	for (const special of LEGACY.special) place({ state, initializer: special.initializer, ring: special.ring, rng })
	markNaturalTombs({ state })
	backups({ state, rng })
	const names: FindParams["local"][] = ["maker", "taken", "creators"]
	const bodies = names.map((local) => find({ state, rng, local }))
	if (bodies[0] !== NO_BODY) target({ state, body: bodies[0]!, category: MAKERS_UNPLUGGED })
	if (bodies[1] !== NO_BODY) target({ state, body: bodies[1]!, category: TAKEN })
	if (bodies[2] !== NO_BODY) target({ state, body: bodies[2]!, category: CREATORS })
	for (const empire of unpluggedEmpires({ state })) {
		const body = claim({ state, rng })
		if (body !== NO_BODY) state.unplugged.homeworlds.push({ empire, body })
	}
	stock({ state, rng })
	populate({ state, rng })
}

function survey({ state, body, empire }: SurveyParams): void {
	const { targets } = state.unplugged
	const ops = state.worlds.systems.specialOps[body]
	if (ops === undefined || (body !== targets.maker && body !== targets.taken && body !== targets.creators)) return
	const mine = isUnplugged({ state, empire })
	const system = state.worlds.bodies.system[body]!
	if (body === targets.maker) ops.anomaly = mine ? MAKERS_UNPLUGGED : MAKERS
	else if (mine) {
		ops.anomaly = ""
		ops.noAnomaly = true
		EVENT_PROJECTS.startStory({ state, empire, id: body === targets.taken ? TAKEN_PROJECT : CREATORS_PROJECT, clues: 0, system, body })
	}
	ops.anomalyLevel = ops.anomaly === "" ? 0 : CATEGORIES.get(ops.anomaly)!.level
}

function surveying({ state, surveyed }: SurveyedParams): void {
	const { targets } = state.unplugged
	for (const { empire, system } of surveyed) {
		for (const body of [targets.maker, targets.taken, targets.creators]) {
			if (body !== NO_BODY && state.worlds.bodies.system[body] === system && state.events.rolled[body] !== 1) survey({ state, body, empire })
		}
	}
}

export const UNPLUGGED_LEGACY = { create, surveying }
