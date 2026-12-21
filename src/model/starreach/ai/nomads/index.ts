import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { GRAPH } from "@/model/shared/graph"
import { NOMAD_DESIGN } from "@/model/starreach/ai/nomads/design"
import { AI_NOMAD_EXTRA } from "@/model/starreach/ai/nomads/extra"
import { AI_NOMAD_HARVEST } from "@/model/starreach/ai/nomads/harvest"
import type { ArkshipAiParams, FundedParams, NearestParams, StationAiParams } from "@/model/starreach/ai/nomads/types"
import type { ArkshipKind } from "@/model/starreach/tables/types"
import { FLEETS } from "@/model/starreach/fleets"
import { NOMAD_KINDS } from "@/model/starreach/nomads/contracts/kinds"
import { NOMAD_CONTRACTS } from "@/model/starreach/nomads/contracts"
import { NOMAD_HARVEST } from "@/model/starreach/nomads/harvest"
import { NOMAD_ORDERS } from "@/model/starreach/nomads/orders"
import { NOMADS } from "@/model/starreach/nomads"
import { NOMAD_STOCKPILE } from "@/model/starreach/nomads/stockpile"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.nomads()
const C = TABLE.constants[0]
const COLLECT_BASE = 100 // common/scripted_actions/03_arkships.txt:1888 collect_waystation_stockpile ai weight base @ai_action_weight_100
const COLLECT_JUMPS = 5 // arkship_harvest_resources max_jumps, used for the remote search because the action names none
const PICKUP_PER_MONTH = 1 - (1 - C.pickupContractChance) ** (PROGRESSION.DAYS_PER_YEAR / 12) // PICKUP_CONTRACT_CHANCE 0.033 per day, common/defines/00_defines.txt:3042, taken over the 30 days between AI steps

function neighbors({ state, system }: NearestParams): number[] {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return Array.from(laneAdjList.subarray(laneAdjOffset[system]!, laneAdjOffset[system + 1]!))
}

function depart({ state, arkship, to }: { state: ArkshipAiParams["state"]; arkship: ArkshipAiParams["arkship"]; to: number }): void {
	const days = FLEETS.travelDays({ state, from: arkship.system, to, speed: NOMADS.ARKSHIP_SPEED })
	if (days < 0) return
	arkship.destination = to
	arkship.arriveDay = state.day + days
}

function funded({ state, empire, category, cost, order }: FundedParams): boolean {
	if (cost === undefined || !AI_BUDGET.affords({ state, empire, category, cost })) return false
	const result = order()
	if (result.accepted) AI_BUDGET.draw({ state, empire, category, cost })
	return result.accepted
}

function waystation({ state, empire, system }: StationAiParams): void {
	const { nomads } = state.actors
	if (NOMAD_HARVEST.targets({ state, system }).length === 0 || nomads.waystations.some((station) => station.system === system)) return
	funded({ state, empire, category: "megastructures_waystations", cost: NOMAD_ORDERS.waystationCost({ state, empire }), order: () => NOMAD_ORDERS.buildWaystation({ state, empire, system, contract: false }) })
}

function stationModules({ state, empire }: { state: StationAiParams["state"]; empire: number }): void {
	for (const station of state.actors.nomads.waystations.filter((entry) => entry.empire === empire && entry.order === null)) {
		for (const module of NOMAD_DESIGN.stationChoices({ state, station })) if (funded({ state, empire, category: "starbases", cost: NOMAD_ORDERS.quote({ kind: "station-module", target: module }), order: () => NOMAD_ORDERS.installStationModule({ state, station, module }) })) break
		const next = NOMAD_ORDERS.stationUpgrade({ state, station })
		if (next) funded({ state, empire, category: "starbases", cost: next.cost, order: () => NOMAD_ORDERS.upgradeStation({ state, station }) })
	}
}

function extraArkship({ state, empire }: { state: ArkshipAiParams["state"]; empire: number }): void { // M37b
	const kinds: ArkshipKind[] = ["civilian", "science", "military"]
	const ranked = kinds.map((kind) => ({ kind, weight: AI_NOMAD_EXTRA.weight({ state, empire, kind }) })).filter((row) => row.weight > 0).sort((a, b) => b.weight - a.weight)
	for (const row of ranked) if (funded({ state, empire, category: "megastructures_arkships", cost: NOMAD_ORDERS.quote({ kind: "arkship", target: row.kind }), order: () => NOMAD_ORDERS.buildArkship({ state, empire, kind: row.kind }) })) return
}

function build({ state, arkship }: ArkshipAiParams): void {
	if (arkship.order !== null) return
	const empire = arkship.empire
	if (funded({ state, empire, category: "starbases", cost: NOMAD_ORDERS.quote({ kind: "level", target: "", arkship }), order: () => NOMAD_ORDERS.upgrade({ state, arkship }) })) return
	for (const choice of NOMAD_DESIGN.arkshipChoices({ state, arkship })) {
		if (arkship.modules.includes(choice.id) || arkship.buildings.includes(choice.id) || arkship.spinal === choice.id) continue
		const order = () => (choice.kind === "module" ? NOMAD_ORDERS.installModule({ state, arkship, module: choice.id }) : choice.kind === "spinal" ? NOMAD_ORDERS.installSpinal({ state, arkship, module: choice.id }) : NOMAD_ORDERS.installBuilding({ state, arkship, building: choice.id }))
		if (funded({ state, empire, category: "starbases", cost: NOMAD_ORDERS.quote({ kind: choice.kind, target: choice.id }), order })) return
	}
}

function contractMove({ state, arkship, rng }: ArkshipAiParams): boolean { // M38
	if (NOMAD_CONTRACTS.activeOf({ state, arkship }) === undefined && rng.random() < PICKUP_PER_MONTH) {
		const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
		const { dist } = GRAPH.bfs({ graph, sources: [arkship.system], maxHops: state.galaxy.systemCount })
		const open = state.actors.nomads.contracts.filter((contract) => contract.carrier < 0 && dist[contract.system]! >= 0).sort((a, b) => dist[a.system]! - dist[b.system]!)
		for (const contract of open) if (NOMAD_CONTRACTS.accept({ state, arkship, contract })) break
	}
	const active = NOMAD_CONTRACTS.activeOf({ state, arkship })
	if (active === undefined) return false
	if (active.system !== arkship.system) {
		depart({ state, arkship, to: active.system })
		return arkship.destination >= 0
	}
	if (active.kind === "deep-scan" || NOMAD_KINDS.of({ kind: active.kind }) !== undefined) return true
	if (active.kind === "build-waystation") {
		if (!state.actors.nomads.projects.some((project) => project.system === arkship.system)) NOMAD_ORDERS.buildWaystation({ state, empire: arkship.empire, system: arkship.system, contract: true })
		return true
	}
	const body = NOMAD_HARVEST.targets({ state, system: arkship.system }).find((entry) => NOMAD_HARVEST.reward({ state, arkship, body: entry })[active.resource] !== undefined)
	if (body === undefined) return false
	waystation({ state, empire: arkship.empire, system: arkship.system })
	arkship.harvestBody = body
	arkship.harvestDone = 0
	return true
}

function remoteStation({ state, arkship }: ArkshipAiParams): { system: number; weight: number } | undefined {
	const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
	const { dist } = GRAPH.bfs({ graph, sources: [arkship.system], maxHops: COLLECT_JUMPS })
	let best: { system: number; weight: number } | undefined
	for (const station of state.actors.nomads.waystations) {
		if (station.empire !== arkship.empire || dist[station.system]! < 0 || !NOMAD_STOCKPILE.hasStock({ station })) continue
		const weight = COLLECT_BASE * NOMAD_STOCKPILE.fillShare({ state, station }) // waystation_collection_fill scales the weight, 03_arkships.txt:1921
		if (best === undefined || weight > best.weight) best = { system: station.system, weight }
	}
	return best
}

function move({ state, arkship, rng }: ArkshipAiParams): void {
	if (arkship.disabled) return // M37b
	if (arkship.harvestBody >= 0 || arkship.destination >= 0 || arkship.collectDone >= 0) return
	if (contractMove({ state, arkship, rng })) return // M38
	if (NOMAD_STOCKPILE.stationHere({ state, arkship }) !== undefined) {
		arkship.collectDone = 0
		return
	}
	const pick = AI_NOMAD_HARVEST.pick({ state, arkship })
	const remote = remoteStation({ state, arkship, rng })
	if (remote !== undefined && (pick === undefined || remote.weight > pick.weight)) {
		depart({ state, arkship, to: remote.system })
		return
	}
	if (pick !== undefined && pick.system === arkship.system) {
		waystation({ state, empire: arkship.empire, system: arkship.system })
		arkship.harvestBody = pick.body
		arkship.harvestDone = 0
		return
	}
	if (pick !== undefined) {
		depart({ state, arkship, to: pick.system })
		return
	}
	if (state.day - arkship.idleSince < C.fallbackIntervalDays) return
	const options = neighbors({ state, system: arkship.system })
	if (options.length === 0) return
	depart({ state, arkship, to: rng.choice(options) })
	state.actors.nomads.stats.strandedMoves += 1
}

function step({ state }: StepParams): void {
	const rng = STATE.rng({ state })
	for (const arkship of state.actors.nomads.arkships) {
		build({ state, arkship, rng })
		if (arkship === state.actors.nomads.arkships.find((entry) => entry.empire === arkship.empire)) extraArkship({ state, empire: arkship.empire })
		move({ state, arkship, rng })
		stationModules({ state, empire: arkship.empire })
	}
}

export const AI_NOMADS = { step }
