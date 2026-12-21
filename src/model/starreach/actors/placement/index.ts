import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { BYPASSES } from "@/model/starreach/actors/bypasses"
import type { FreeParams, PickParams, StateRef } from "@/model/starreach/actors/placement/types"
import { GRAPH } from "@/model/shared/graph"
import { PRIMITIVES } from "@/model/starreach/actors/primitives"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { FallenTypeRow, MarauderClanRow, TemplateMonster } from "@/model/starreach/tables/types"

const C = TABLES.actors().constants[0]
const SCENARIO = TABLES.galaxySize().scenario[0]
const SQ_RELAX = 0.5
const SPECIAL_IDS = new Set(TABLES.specialSystems().spawns.map((row) => row.id)) // M24

function jumpsFromHomes({ state }: StateRef): Int32Array {
	const { galaxy } = state
	return GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [...galaxy.homes], maxHops: Number.MAX_SAFE_INTEGER }).dist
}

function sqDistance({ state, a, b }: { state: GameState; a: number; b: number }): number {
	const { positions } = state.galaxy
	return (positions[a * 2]! - positions[b * 2]!) ** 2 + (positions[a * 2 + 1]! - positions[b * 2 + 1]!) ** 2
}

function free({ state, minJumps, taken, minSqDistance }: FreeParams): number[] {
	const dist = jumpsFromHomes({ state })
	const found: number[] = []
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (state.galaxy.systemOwner[system] !== -1 || state.galaxy.homes.includes(system) || dist[system]! < minJumps || SPECIAL_IDS.has(state.worlds.systems.template[system]!)) continue // M24: special systems keep their template
		if (taken.some((other) => sqDistance({ state, a: system, b: other }) < minSqDistance)) continue
		found.push(system)
	}
	return found
}

function pick({ state, minJumps, taken, minSqDistance, needsWorld }: PickParams, rng: SharedRng): number {
	for (const scale of [1, SQ_RELAX, 0]) {
		const candidates = free({ state, minJumps, taken, minSqDistance: minSqDistance * scale }).filter((system) => !needsWorld || ACTOR_EMPIRES.homeBody({ state, system }) >= 0)
		if (candidates.length > 0) return rng.choice(candidates)
	}
	return -1
}

function fallenFleets({ state, empire, system, type, rng }: { state: GameState; empire: number; system: number; type: string; rng: SharedRng }): void {
	const weights = ACTOR_FLEETS.fallenWeights({ type })
	const second = ((C.secondFleetChanceBase + C.difficulty) * C.secondFleetChancePerDifficulty) / 100
	const third = (C.thirdFleetChancePerDifficulty * C.difficulty) / 100
	const fleets = 1 + Number(rng.random() < second) + Number(rng.random() < third)
	for (let index = 0; index < fleets; index++) {
		ACTOR_FLEETS.spawn({ state, empire, system, mix: ACTOR_FLEETS.draw({ rng, weights, budget: C.startingFleetSize * C.fallenEmpireStrengthScaleDefault * C.randomFleetSizeUnit }) })
	}
}

function createFallen({ state, row, system, rng }: { state: GameState; row: FallenTypeRow; system: number; rng: SharedRng }): void {
	const empire = ACTOR_EMPIRES.create({
		state,
		kind: "fallen",
		type: row.id,
		system,
		archetype: row.archetype,
		ethicWeights: { [row.ethic]: 1 },
		authority: row.authority,
		civics: row.civics,
		techTier: C.fallenTechTier,
		resources: row.resources,
		pops: C.capitalPops,
		cluster: -1,
		personality: `dormant-${row.personality}`,
	})
	fallenFleets({ state, empire, system, type: row.id, rng })
}

function placeFallen({ state, rng }: { state: GameState; rng: SharedRng }): void {
	const shape = TABLES.galaxyShapes().shapes.find((row) => row.id === state.galaxy.shape)!
	const taken: number[] = [...state.galaxy.homes]
	const types = TABLES.actors().fallenTypes
	for (let count = 0; count < SCENARIO.fallenEmpireDefault; count++) {
		const system = pick({ state, minJumps: C.borderJumps + 1, taken, minSqDistance: shape.fallenEmpires.minSqDistBetween, needsWorld: true }, rng)
		if (system < 0) return
		const row = rng.weightedChoice(types.map((entry) => ({ v: entry, w: entry.weight })))!
		createFallen({ state, row, system, rng })
		taken.push(system)
	}
}

function createRaider({ state, clan, system }: { state: GameState; clan: MarauderClanRow; system: number }): number {
	const empire = ACTOR_EMPIRES.create({
		state,
		kind: "marauder",
		type: clan.id,
		system,
		archetype: "biological",
		ethicWeights: clan.ethicWeights,
		authority: "autocrat",
		civics: clan.civics,
		techTier: C.marauderTechTier,
		resources: {},
		pops: 0,
		cluster: clan.clan,
		personality: "",
	})
	ACTOR_FLEETS.spawn({ state, empire, system, mix: clan.fleet.map((entry) => ({ ship: entry.ship, count: entry.count })) })
	return empire
}

function placeMarauders({ state, rng }: { state: GameState; rng: SharedRng }): void {
	const shape = TABLES.galaxyShapes().shapes.find((row) => row.id === state.galaxy.shape)!
	const taken: number[] = [...state.galaxy.homes, ...state.actors.records.map((record) => state.galaxy.homes[record.empire]!)]
	for (const clan of TABLES.actors().marauderClans.slice(0, SCENARIO.marauderEmpireDefault)) {
		const system = pick({ state, minJumps: C.borderJumps, taken, minSqDistance: shape.countries.minSqDistBetween, needsWorld: false }, rng)
		if (system < 0) return
		createRaider({ state, clan, system })
		taken.push(system)
	}
}

function guardianTemplates(): Map<string, TemplateMonster[]> {
	const found = new Map<string, TemplateMonster[]>()
	const rows = [...TABLES.systemTemplates().templates.filter((row) => row.group === "guardian"), ...TABLES.specialSystems().templates]
	for (const row of rows) {
		if ((row.monsters?.length ?? 0) > 0) found.set(row.id, row.monsters!)
	}
	return found
}

function placeGuardians({ state }: { state: GameState }): void {
	const guarded = guardianTemplates()
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		const monsters = guarded.get(state.worlds.systems.template[system]!)
		if (monsters === undefined || state.galaxy.systemOwner[system] !== -1 || state.galaxy.homes.includes(system)) continue
		const empire = ACTOR_EMPIRES.create({
			state,
			kind: "guardian",
			type: state.worlds.systems.template[system]!,
			system,
			archetype: "machine",
			ethicWeights: { collective: 1 },
			authority: "machine-mind",
			civics: [],
			techTier: C.guardianTechTier,
			resources: {},
			pops: 0,
			cluster: -1,
			personality: "",
		})
		ACTOR_FLEETS.spawn({ state, empire, system, mix: monsters.map((entry) => ({ ship: entry.design, count: entry.count })) })
	}
}

function placeBypasses({ state, rng }: { state: GameState; rng: SharedRng }): void {
	const dist = jumpsFromHomes({ state })
	for (let pair = 0; pair < SCENARIO.numWormholePairsDefault; pair++) {
		const first = pick({ state, minJumps: C.borderJumps, taken: [], minSqDistance: 0, needsWorld: false }, rng)
		if (first < 0) return
		const { galaxy } = state
		const far = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [first], maxHops: Number.MAX_SAFE_INTEGER }).dist
		const options = free({ state, minJumps: C.borderJumps, taken: [first], minSqDistance: 0 }).filter((system) => far[system]! >= C.wormholeMinJumps && dist[system]! >= 0)
		if (options.length === 0) return
		BYPASSES.wormhole({ state, a: first, b: rng.choice(options) })
	}
	for (let gateway = 0; gateway < SCENARIO.numGatewaysDefault; gateway++) {
		const system = pick({ state, minJumps: C.borderJumps, taken: [], minSqDistance: 0, needsWorld: false }, rng)
		if (system >= 0) state.actors.bypasses.push({ kind: "gateway", a: system, b: -1, active: false })
	}
}

function place({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	placeFallen({ state, rng })
	placeMarauders({ state, rng })
	placeGuardians({ state })
	PRIMITIVES.place({ state })
	placeBypasses({ state, rng })
}


export const ACTOR_PLACEMENT = { free, place, createRaider, jumpsFromHomes }
