import { MATRIX } from "@/model/shared/matrix"
import { DEPOSITS } from "@/model/starreach/generation/deposits" // M32
import type { AddBodyParams, BodyRef, ExtendBodiesParams, MoveBodyParams, RemoveBodyParams, SystemBodiesParams } from "@/model/starreach/generation/bodies/types"
import { TABLES } from "@/model/starreach/tables"

const REMOVED_CLASS = "removed"
const STAR_CLASSES = new Set(TABLES.planetClasses().classes.filter((row) => row.isStar).map((row) => row.id))

function ofSystem({ state, system }: SystemBodiesParams): number[] {
	const { systems } = state.worlds
	const first = systems.firstBody[system]!
	const bodies: number[] = []
	for (let body = first; body < first + systems.bodyCount[system]!; body++) bodies.push(body)
	return bodies.concat(systems.madeBodies[String(system)] ?? [])
}

function extend({ state, count }: ExtendBodiesParams): number {
	const { bodies, deposits: depositTable } = state.worlds
	const first = bodies.count
	const length = first + count
	bodies.system = MATRIX.growRows({ values: bodies.system, width: count })
	bodies.parent = MATRIX.growRows({ values: bodies.parent, width: count })
	bodies.size = MATRIX.growRows({ values: bodies.size, width: count })
	bodies.orbit = MATRIX.growRows({ values: bodies.orbit, width: count })
	bodies.angle = MATRIX.growRows({ values: bodies.angle, width: count })
	bodies.ring = MATRIX.growRows({ values: bodies.ring, width: count })
	bodies.moons = MATRIX.growRows({ values: bodies.moons, width: count })
	bodies.primaryStar = MATRIX.growRows({ values: bodies.primaryStar, width: count })
	bodies.homeEmpire = MATRIX.growRows({ values: bodies.homeEmpire, width: count })
	bodies.guaranteed = MATRIX.growRows({ values: bodies.guaranteed, width: count })
	bodies.noBlockers = MATRIX.growRows({ values: bodies.noBlockers, width: count })
	bodies.noFeatures = MATRIX.growRows({ values: bodies.noFeatures, width: count })
	bodies.count = length
	depositTable.districtSlots = MATRIX.growRows({ values: depositTable.districtSlots, width: count })
	depositTable.generatorCap = MATRIX.growRows({ values: depositTable.generatorCap, width: count })
	depositTable.miningCap = MATRIX.growRows({ values: depositTable.miningCap, width: count })
	depositTable.farmingCap = MATRIX.growRows({ values: depositTable.farmingCap, width: count })
	for (let body = first; body < length; body++) {
		bodies.classId[body] = ""
		bodies.homeEmpire[body] = -1
		depositTable.deposits.push([])
		depositTable.blockers.push([])
		state.worlds.features.features.push([])
	}
	return first
}

function add({ state, draft }: AddBodyParams): number {
	const { bodies, systems, deposits: depositTable } = state.worlds
	const body = extend({ state, count: 1 })
	bodies.system[body] = draft.system
	bodies.parent[body] = draft.parent
	bodies.classId[body] = draft.classId
	bodies.size[body] = draft.size
	bodies.orbit[body] = draft.orbit
	bodies.angle[body] = draft.angle
	bodies.noBlockers[body] = 1
	bodies.noFeatures[body] = 1
	depositTable.districtSlots[body] = draft.districtSlots
	depositTable.generatorCap[body] = draft.generatorCap
	depositTable.miningCap[body] = draft.miningCap
	depositTable.farmingCap[body] = draft.farmingCap
	const key = String(draft.system)
	systems.madeBodies[key] = [...(systems.madeBodies[key] ?? []), body]
	return body
}

function move({ state, body, system }: MoveBodyParams): void { // M37 arkship homes travel between systems
	const { bodies, systems } = state.worlds
	const from = String(bodies.system[body]!)
	systems.madeBodies[from] = (systems.madeBodies[from] ?? []).filter((entry) => entry !== body)
	systems.madeBodies[String(system)] = [...(systems.madeBodies[String(system)] ?? []), body]
	bodies.system[body] = system
}

function remove({ state, body }: RemoveBodyParams): void {
	const { bodies, deposits } = state.worlds
	bodies.classId[body] = REMOVED_CLASS
	DEPOSITS.clear({ deposits, body }) // M32 shared with planet killers
	state.worlds.features.features[body] = []
}

function isStar({ state, body }: BodyRef): boolean {
	return STAR_CLASSES.has(state.worlds.bodies.classId[body]!)
}

export const BODIES = { ofSystem, extend, add, move, remove, isStar }
