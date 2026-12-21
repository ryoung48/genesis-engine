import { GRAPH } from "@/model/shared/graph"
import type { HarvestPick, PickParams, TargetOfParams, WeightParams } from "@/model/starreach/ai/nomads/harvest/types"
import { NOMAD_HARVEST } from "@/model/starreach/nomads/harvest"
import type { ResourceStock } from "@/model/starreach/economy/types"

const BASE_WEIGHT = 15 // common/scripted_actions/03_arkships.txt:367-476 arkship_harvest_resources base @ai_action_weight_15
const MAX_JUMPS = 5 // same action max_jumps = @ai_action_weight_5
const GOOD_ENOUGH = 30 // same action good_enough_weight = @ai_action_weight_30
const NEAR_FACTOR = 2 // scripted_actions/ai_distance_modifiers within one jump
const LOCAL_FACTOR = 3 // same file, planet in the arkship's own system
const SIZE_SCALE = 5 // arkship_harvest_resource_ai_weight_value clamp(total deposit size 1..5) * 5
const SIZE_MAX = 5
const CONTRACT_FACTOR = 100 // planets that are the target of a harvest contract
const LOW_STOCK = 1000 // low-resource boost below this stockpile for the class's rare resource
const LOW_FACTOR = 5
const UNSURVEYED_FACTOR = 0.05 // inline_scripts/scripted_actions/ai_harvest_automation_modifiers.txt AI default: unsurveyed on
const RARE_OF_CLASS = new Map<string, keyof ResourceStock>([
	["gas-giant", "nebular-gas"],
	["toxic", "nebular-gas"],
	["frozen", "lattice-crystals"],
	["crystal-asteroid", "lattice-crystals"],
	["molten", "volatile-particulates"],
])

function contractTarget({ state, empire, body }: TargetOfParams): boolean {
	return state.actors.nomads.contracts.some((contract) => contract.targets.includes(body) && state.actors.nomads.arkships.some((ship) => ship.id === contract.carrier && ship.empire === empire))
}

function weightOf({ state, arkship, body, jumps }: WeightParams): number {
	const system = state.worlds.bodies.system[body]!
	const owner = state.galaxy.systemOwner[system]!
	const targeted = contractTarget({ state, empire: arkship.empire, body })
	const here = state.actors.nomads.waystations.some((station) => station.system === system)
	if (!targeted && (here || (owner !== -1 && owner !== arkship.empire))) return 0 // automation AI defaults: waystation, friendly and hostile systems off
	let weight = BASE_WEIGHT
	if (jumps <= 1) weight *= NEAR_FACTOR
	if (jumps === 0) weight *= LOCAL_FACTOR
	const total = Object.values(NOMAD_HARVEST.sizesOf({ state, body })).reduce((sum, size) => sum + size, 0)
	weight *= Math.min(SIZE_MAX, Math.max(1, total)) * SIZE_SCALE
	if (targeted) weight *= CONTRACT_FACTOR
	const rare = RARE_OF_CLASS.get(state.worlds.bodies.classId[body]!)
	if (rare !== undefined && state.stockpiles[arkship.empire]!.resources[rare] < LOW_STOCK) weight *= LOW_FACTOR
	if (state.knowledge.surveyed[arkship.empire * state.galaxy.systemCount + system] !== 1) weight *= UNSURVEYED_FACTOR
	return weight
}

function pick({ state, arkship }: PickParams): HarvestPick | undefined {
	const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
	const { dist } = GRAPH.bfs({ graph, sources: [arkship.system], maxHops: MAX_JUMPS })
	const order: number[] = []
	for (let system = 0; system < state.galaxy.systemCount; system++) if (dist[system]! >= 0) order.push(system)
	order.sort((a, b) => dist[a]! - dist[b]!)
	let best: HarvestPick | undefined
	for (const system of order) {
		for (const body of NOMAD_HARVEST.targets({ state, system })) {
			const weight = weightOf({ state, arkship, body, jumps: dist[system]! })
			if (weight > 0 && (best === undefined || weight > best.weight)) best = { system, body, weight }
		}
		if (best !== undefined && best.weight >= GOOD_ENOUGH) return best
	}
	return best
}

export const AI_NOMAD_HARVEST = { pick, weightOf }
