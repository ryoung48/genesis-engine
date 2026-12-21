import { FALLEN_GUARDIANS } from "@/model/starreach/actors/fallen/guardians"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { ACTOR_HOSTILITY } from "@/model/starreach/actors/hostility"
import { ACTOR_PLACEMENT } from "@/model/starreach/actors/placement"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import type { CreateParams, FleetsParams, PreyParams, RecordRef, RowRef, StateRef } from "@/model/starreach/actors/crisis/types"
import type { CrisisRecord } from "@/model/starreach/actors/types"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { GRAPH } from "@/model/shared/graph"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { CrisisTypeRow } from "@/model/starreach/tables/types"
import { TRANSFER } from "@/model/starreach/territory/transfer"

const C = TABLES.actors().constants[0]
const SCENARIO = TABLES.galaxySize().scenario[0]
const ROWS = new Map<string, CrisisTypeRow>(TABLES.actors().crisisTypes.map((row) => [row.id, row]))
const END_GAME_ROWS = TABLES.actors().crisisTypes.filter((row) => row.trigger === "end-game")
const JUMP_DRIVE_TECH = "jump-drive-1"
const PURGE_STEP = 1
const MIN_GROUP = 1

function rowOf({ type }: RowRef): CrisisTypeRow {
	return ROWS.get(type)!
}

function blank(): CrisisRecord {
	return { empire: -1, type: "", spawnDay: -1, nextReinforce: -1, defeated: false, taken: [], garrison: [], roamers: [], factory: -1 }
}

function due({ state }: StateRef): boolean {
	const early = state.techs.some((techs, empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && techs.includes(JUMP_DRIVE_TECH))
	return ACTOR_SCHEDULE.endYears({ state }) >= (early ? C.crisisEarlyYears : C.crisisRegularYears)
}

function active({ state }: StateRef): boolean {
	const { crisis } = state.actors
	return crisis.empire >= 0 && !crisis.defeated
}

function records({ state }: StateRef): CrisisRecord[] {
	return [state.actors.crisis, ...state.actors.midCrises].filter((record) => record.empire >= 0 && !record.defeated)
}

function addFleets({ state, fleets, empire, system, type }: FleetsParams): void {
	const rng = STATE.rng({ state })
	const weights = rowOf({ type }).mix.map((entry) => ({ ship: entry.ship, weight: entry.weight, max: Number.MAX_SAFE_INTEGER }))
	for (let count = 0; count < fleets; count++) ACTOR_FLEETS.spawn({ state, empire, system, mix: ACTOR_FLEETS.draw({ rng, weights, budget: C.crisisNavySizeLimit }) })
}

function create({ state, row, system }: CreateParams): CrisisRecord {
	const empire = ACTOR_EMPIRES.create({
		state,
		kind: "crisis",
		type: row.id,
		system,
		archetype: row.archetype,
		ethicWeights: { collective: 1 },
		civics: [],
		authority: row.archetype === "machine" ? "machine-mind" : "hive",
		techTier: row.techTier,
		resources: {},
		pops: 0,
		cluster: -1,
		personality: "",
	})
	ACTOR_EMPIRES.survey({ state, empire, systems: "all" })
	return { ...blank(), empire, type: row.id, spawnDay: state.day, nextReinforce: state.day + C.crisisReinforceDays }
}

function spawn({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const dist = ACTOR_PLACEMENT.jumpsFromHomes({ state })
	const options = ACTOR_PLACEMENT.free({ state, minJumps: C.borderJumps, taken: [], minSqDistance: 0 })
	if (options.length === 0) return
	const system = options.reduce((best, entry) => (dist[entry]! > dist[best]! ? entry : best), options[0]!)
	const row = rng.weightedChoice(END_GAME_ROWS.map((entry) => ({ v: entry, w: entry.weight })))! // M41 events/crisis_trigger_events.txt:59-278 weights
	state.actors.crisis = create({ state, row, system })
	GALACTIC_FLAGS.set({ state, flag: "galactic_crisis_happened", days: 0 }) // events/crisis_trigger_events.txt:116, 189, 262, 344
	FALLEN_GUARDIANS.mark({ state }) // awaken_guardians_of_the_galaxy at the start of each end-game crisis (events/crisis_events_1.txt:380, crisis_events_2.txt:116, crisis_events_3.txt:1091, gray_goo_events.txt:20)
	if (row.layout !== "queen") addFleets({ state, fleets: Math.round(C.crisisSpawnFleets * SCENARIO.crisisStrength), empire: state.actors.crisis.empire, system, type: row.id }) // M41 the queen is armed by SYNTH_QUEEN
	ACTOR_HOSTILITY.sync({ state })
}

function declareWars({ state, record }: RecordRef): void {
	const { empire } = record
	for (let target = 0; target < state.galaxy.homes.length; target++) {
		if (target === empire || state.wars.eliminated.includes(target) || SUBJECT_RECORDS.overlordOf({ state, subject: target }) === empire) continue
		const kind = ACTOR_ROSTER.kindOf({ state, empire: target })
		if (kind !== "regular" && kind !== "awakened") continue
		RELATIONS.meet({ state, a: empire, b: target })
		COMMANDS.apply({ state, command: { kind: "declare-war", empire, target, goal: "ae-total-war" } })
	}
}

function nearestPrey({ state, from, empire }: PreyParams): number {
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [from], maxHops: Number.MAX_SAFE_INTEGER })
	let best = -1
	galaxy.systemOwner.forEach((owner, system) => {
		if (owner < 0 || owner === empire || system === from || dist[system]! < 0 || SUBJECT_RECORDS.overlordOf({ state, subject: owner }) === empire) return
		if (best === -1 || dist[system]! < dist[best]!) best = system
	})
	return best
}

function conquer({ state, record }: RecordRef): void {
	const { empire } = record
	for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === empire)) {
		const owner = state.galaxy.systemOwner[fleet.system]!
		const defended = state.fleets.fleets.some((other) => other.empire === owner && other.system === fleet.system)
		if (owner >= 0 && owner !== empire && !defended && SUBJECT_RECORDS.overlordOf({ state, subject: owner }) !== empire) {
			TRANSFER.system({ state, system: fleet.system, to: empire })
			record.taken.push({ system: fleet.system, from: owner })
			continue
		}
		if (fleet.travelLeft > 0 || fleet.route.length > 0) continue
		const target = nearestPrey({ state, from: fleet.system, empire })
		if (target >= 0) COMMANDS.apply({ state, command: { kind: "move-fleet", empire, fleet: fleet.id, stops: [target] } })
	}
}

function purge({ state, record }: RecordRef): void {
	for (const colony of state.colonies) {
		if (colony.empire !== record.empire) continue
		for (const group of colony.groups) group.count = Math.max(MIN_GROUP, group.count - PURGE_STEP)
	}
}

function restore({ state, record }: RecordRef): void {
	for (const entry of record.taken) {
		if (state.galaxy.systemOwner[entry.system] === record.empire && !state.wars.eliminated.includes(entry.from)) TRANSFER.system({ state, system: entry.system, to: entry.from })
	}
}

function defeat({ state, record }: RecordRef): void {
	record.defeated = true
	restore({ state, record })
	ACTOR_EMPIRES.release({ state, empire: record.empire })
}

function reinforce({ state, record }: RecordRef): void {
	if (state.day < record.nextReinforce) return
	addFleets({ state, fleets: C.crisisReinforceFleets, empire: record.empire, system: state.galaxy.homes[record.empire]!, type: record.type })
	record.nextReinforce = state.day + C.crisisReinforceDays
}

function month({ state }: StateRef): void {
	const record = state.actors.crisis
	if (record.empire < 0) {
		if (due({ state })) spawn({ state })
		return
	}
	if (record.defeated) return
	if (rowOf({ type: record.type }).reinforce === "none" && state.crisisPaths.queen.stage === 0) return // M41 not armed yet
	if (ACTOR_FLEETS.ofEmpire({ state, empire: record.empire }).length === 0) {
		defeat({ state, record })
		return
	}
	if (rowOf({ type: record.type }).reinforce === "none") return // M41 the synth queen runs its own timeline (SYNTH_QUEEN.month)
	reinforce({ state, record })
	declareWars({ state, record })
	conquer({ state, record })
	purge({ state, record })
}

export const CRISIS = { active, records, blank, rowOf, create, addFleets, declareWars, conquer, defeat, month }
