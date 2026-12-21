import { CRISIS } from "@/model/starreach/actors/crisis"
import type { ArmParams, QueenRef, RecordRef, StateRef } from "@/model/starreach/actors/crisis/synth-queen/types"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { CrisisRecord } from "@/model/starreach/actors/types"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { COLONY } from "@/model/starreach/colonies"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { GRAPH } from "@/model/shared/graph"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import type { PlanetKillerRow } from "@/model/starreach/tables/types"
import { TRANSFER } from "@/model/starreach/territory/transfer"

const ROW = CRISIS.rowOf({ type: "synth-queen" })
const SCENARIO = TABLES.galaxySize().scenario[0]
const DOOM = SITUATION.row({ type: "situation-synth-queen-doomclock" })
const TITAN = "queen-titan"
const WAR_FLEETS = 6
const WAR_FLEET_SHIPS = [{ ship: "queen-harrier", count: 9 }, { ship: "queen-royal-guard", count: 2 }]
const STORM_STEP_DAYS = 360
const STORM_STEPS = 2
const WEAKEN_AFTER_STEPS = 3
const FALLEN_HIT_DAYS = 180
const FALLEN_SHIPS_LOST = 0.8
const DOOM_WAR_STAGE = 3
const DOOM_BUFF_STAGE = 4
const QUEENSLAYER_BUILD_SPEED = 0.5
const GOO_CLASS = "gray-goo"
const WIPE: PlanetKillerRow = { ...TABLES.apocalypse().weapons[0]!, effects: [{ op: "kill-pops", who: "all" }, { op: "destroy-colony" }, { op: "set-class", to: GOO_CLASS }] }

function recordOf({ state }: StateRef): CrisisRecord | undefined {
	const { crisis } = state.actors
	return crisis.type === ROW.id && crisis.empire >= 0 && !crisis.defeated ? crisis : undefined
}

function arm({ state, record, system }: ArmParams): void {
	ACTOR_FLEETS.spawnCounts({ state, empire: record.empire, system, counts: [{ ship: TITAN, count: 1 }] })
	for (let fleet = 0; fleet < WAR_FLEETS; fleet++) ACTOR_FLEETS.spawnCounts({ state, empire: record.empire, system, counts: WAR_FLEET_SHIPS })
	state.crisisPaths.queen.stage = 1
}

function storm({ state, record, queen }: QueenRef): void {
	const age = state.day - record.spawnDay
	const radius = Math.min(STORM_STEPS, Math.floor(age / STORM_STEP_DAYS))
	if (radius !== queen.radius || queen.storm.length === 0) {
		const { galaxy } = state
		const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [galaxy.homes[record.empire]!], maxHops: radius })
		queen.storm = []
		dist.forEach((jumps, system) => {
			if (jumps >= 0) queen.storm.push(system)
		})
		queen.radius = radius
	}
	const stormed = new Set(queen.storm)
	for (const colony of state.colonies) {
		if (colony.empire === record.empire || !stormed.has(colony.system) || COLONY.totalPops({ groups: colony.groups }) <= 0) continue
		PLANET_EFFECTS.run({ state, empire: record.empire, row: WIPE, body: colony.body })
	}
}

function fallenColonies({ state }: StateRef) {
	const empires = new Set([...ACTOR_ROSTER.ofKind({ state, kind: "fallen" }), ...ACTOR_ROSTER.ofKind({ state, kind: "awakened" })].map((entry) => entry.empire))
	return state.colonies.filter((colony) => empires.has(colony.empire) && COLONY.totalPops({ groups: colony.groups }) > 0).sort((a, b) => a.capitalTier - b.capitalTier)
}

function weaken({ state, record, queen }: QueenRef): void {
	if (!queen.fogged) {
		queen.fogged = true
		for (const entry of [...ACTOR_ROSTER.ofKind({ state, kind: "fallen" }), ...ACTOR_ROSTER.ofKind({ state, kind: "awakened" })]) {
			const fleets = ACTOR_FLEETS.ofEmpire({ state, empire: entry.empire })
			for (const fleet of fleets.slice(0, Math.round(fleets.length * FALLEN_SHIPS_LOST))) ACTOR_FLEETS.disband({ state, fleet })
		}
		queen.nextHit = state.day
	}
	if (state.day < queen.nextHit) return
	const target = fallenColonies({ state })[0]
	if (target === undefined) return
	PLANET_EFFECTS.run({ state, empire: record.empire, row: WIPE, body: target.body })
	queen.nextHit = state.day + FALLEN_HIT_DAYS
}

function doomStage({ progress }: { progress: number }): number {
	return DOOM.stages.filter((stage) => progress >= stage.end).length + 1
}

function conquered({ state, record }: RecordRef): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		const kind = ACTOR_ROSTER.kindOf({ state, empire })
		if (kind !== "regular" && kind !== "awakened") continue
		TRANSFER.empire({ state, from: empire, to: record.empire })
	}
}

function doomclock({ state, record, queen }: QueenRef): void {
	if (queen.doomStart < 0) {
		if (fallenColonies({ state }).length > 0) return
		queen.doomStart = state.day
	}
	queen.doom += DOOM.monthly.base * Math.cbrt(SCENARIO.crisisStrength)
	queen.doomStage = doomStage({ progress: queen.doom })
	if (queen.doomStage >= DOOM_WAR_STAGE) {
		if (!queen.warDeclared) {
			queen.warDeclared = true
			MODIFIERS.invalidate()
		}
		CRISIS.declareWars({ state, record })
		CRISIS.conquer({ state, record })
	}
	if (queen.doomStage >= DOOM_BUFF_STAGE && !queen.buffed) {
		queen.buffed = true
		MODIFIERS.invalidate()
	}
	if (queen.doom >= DOOM.stages[DOOM.stages.length - 1]!.end) {
		queen.victorious = true
		conquered({ state, record })
	}
}

function month({ state }: StateRef): void {
	const record = recordOf({ state })
	const queen = state.crisisPaths.queen
	if (record === undefined || queen.victorious) return
	if (queen.stage === 0) {
		arm({ state, record, system: state.galaxy.homes[record.empire]! })
		return
	}
	const age = state.day - record.spawnDay
	storm({ state, record, queen })
	if (age < WEAKEN_AFTER_STEPS * STORM_STEP_DAYS) return
	queen.stage = 2
	weaken({ state, record, queen })
	doomclock({ state, record, queen })
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" || !state.crisisPaths.queen.buffed || ACTOR_ROSTER.kindOf({ state, empire: scope.empire }) !== "regular") return {}
	return { "ship-build-speed": QUEENSLAYER_BUILD_SPEED } as ModifierSet
}

export const SYNTH_QUEEN = { recordOf, month, modifierSource }
