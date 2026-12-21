import { GRAPH } from "@/model/shared/graph"
import { BODIES } from "@/model/starreach/generation/bodies"
import { FLAGS } from "@/model/starreach/flags"
import type { BodiesParams, ClearParams, FlagParams, NearestParams, PlaceParams } from "@/model/starreach/frontiers/placement/types"
import { TABLES } from "@/model/starreach/tables"
import type { SpecialBodyOps } from "@/model/starreach/tables/types"

const CATEGORIES = new Map(TABLES.extremeFrontiers().categories.map((row) => [row.id, row]))
const CLASSES = new Map(TABLES.planetClasses().classes.map((row) => [row.id, row]))
const SPECIAL_IDS = new Set(TABLES.specialSystems().spawns.map((row) => row.id))
const OPS_BLANK: SpecialBodyOps = { clearDeposits: false, deposits: [], randomDeposits: 0, flags: [], modifiers: [], anomaly: "", anomalyLevel: 0, noAnomaly: false, target: "" }

function flagKey({ flag, system }: Pick<FlagParams, "flag" | "system">): string {
	return `star:${flag}:${system}`
}

function flagged({ state, empire, flag, system }: FlagParams): boolean {
	return FLAGS.value({ state, empire, flag: flagKey({ flag, system }) }) > 0
}

function open({ state, empire, flag, system }: FlagParams): boolean {
	const owner = state.galaxy.systemOwner[system]!
	return (owner === empire || owner < 0) && !state.galaxy.homes.includes(system) && !SPECIAL_IDS.has(state.worlds.systems.template[system]!) && !flagged({ state, empire, flag, system })
}

function closest({ state, empire, minSteps, maxSteps, accept, rng }: NearestParams): number {
	const { dist } = GRAPH.bfs({ graph: { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }, sources: [state.galaxy.homes[empire]!], maxHops: maxSteps })
	let best = Number.POSITIVE_INFINITY
	let ties: number[] = []
	for (let system = 0; system < dist.length; system++) {
		const hops = dist[system]!
		if (hops < minSteps || hops > maxSteps || !accept(system)) continue
		if (hops < best) {
			best = hops
			ties = []
		}
		if (hops === best) ties.push(system)
	}
	return ties.length === 0 ? -1 : rng.choice(ties)
}

function bodiesOf({ state, systems, excluded }: BodiesParams): number[] {
	const colonized = new Set(state.colonies.map((colony) => colony.body))
	const found: number[] = []
	for (const system of systems) {
		for (const body of BODIES.ofSystem({ state, system })) {
			const classId = state.worlds.bodies.classId[body]!
			if (BODIES.isStar({ state, body }) || CLASSES.get(classId)?.isAsteroid || excluded.includes(classId)) continue
			if ((state.worlds.systems.specialOps[body]?.anomaly ?? "") !== "" || colonized.has(body) || state.worlds.bodies.homeEmpire[body]! >= 0) continue
			found.push(body)
		}
	}
	return found
}

function put({ state, body, category }: { state: PlaceParams["state"]; body: number; category: string }): void {
	state.worlds.systems.specialOps[body] = { ...(state.worlds.systems.specialOps[body] ?? OPS_BLANK), anomaly: category, anomalyLevel: CATEGORIES.get(category)!.level }
}

function place({ state, empire, op, rng }: PlaceParams): boolean {
	const system = closest({ state, empire, minSteps: op.minSteps, maxSteps: op.maxSteps, accept: (candidate) => open({ state, empire, flag: op.flag, system: candidate }), rng })
	let body = -1
	if (system >= 0) {
		FLAGS.raise({ state, empire, flag: flagKey({ flag: op.flag, system }) })
		const inside = bodiesOf({ state, systems: [system], excluded: op.excluded })
		if (inside.length > 0) body = rng.choice(inside)
	}
	if (body < 0) {
		const owned: number[] = []
		for (let index = 0; index < state.galaxy.systemOwner.length; index++) if (state.galaxy.systemOwner[index] === empire) owned.push(index)
		const border = bodiesOf({ state, systems: owned, excluded: op.excluded })
		if (border.length > 0) body = rng.choice(border)
	}
	if (body < 0) return false
	put({ state, body, category: op.category })
	return true
}

function clear({ state, empire, op, rng }: ClearParams): number {
	let cleared = 0
	for (let round = 0; round < op.count; round++) {
		const system = closest({ state, empire, minSteps: op.minSteps, maxSteps: op.maxSteps, accept: (candidate) => flagged({ state, empire, flag: op.flag, system: candidate }), rng })
		if (system < 0) break
		delete FLAGS.of({ state, empire })[flagKey({ flag: op.flag, system })]
		cleared += 1
	}
	return cleared
}

export const FRONTIER_PLACEMENT = { place, clear }
