import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { GRAPH } from "@/model/shared/graph"
import type { ForgerRef, NeighborRule } from "@/model/starreach/infernals/forger/types"
import { TABLES } from "@/model/starreach/tables"

const CIVICS = TABLES.infernals().civicStart[0]!.civics
const SKIPPED_ORIGINS = ["doomsday", "shattered-ring", "necrophage", "void-dwellers", "common-ground", "hegemon", "life-seeded"] // events/infernals_1_events.txt:29-37
const NECROPHAGE = "necrophage"
const VOLCANIC = "volcanic"
const MIN_STEPS = 1 // :41 min_steps
const MAX_STEPS = 3 // :41 max_steps
const RULES: NeighborRule[] = [
	{ rank: 1, classId: "scrub" }, // :40-50 neighbor_t1_first_colony
	{ rank: 2, classId: "dune" }, // :51-61 neighbor_t2_second_colony
]

function nearest({ state, empire, rank }: ForgerRef & { empire: number; rank: number }): number {
	const { galaxy, worlds } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [galaxy.homes[empire]!], maxHops: MAX_STEPS })
	let best = -1
	for (let body = 0; body < worlds.bodies.count; body++) {
		if (worlds.bodies.guaranteed[body] !== rank) continue
		const jumps = dist[worlds.bodies.system[body]!]!
		if (jumps < MIN_STEPS || (best >= 0 && jumps >= dist[worlds.bodies.system[best]!]!)) continue
		best = body
	}
	return best
}

function reroll({ state }: ForgerRef): void {
	state.governments.forEach((government, empire) => {
		if (!government.civics.some((civic) => CIVICS.includes(civic))) return
		const origin = state.empireTypes[empire]!.origin
		if (origin === NECROPHAGE) {
			for (const rule of RULES) {
				const body = nearest({ state, empire, rank: rule.rank })
				if (body >= 0 && state.worlds.bodies.classId[body] === VOLCANIC) state.worlds.bodies.classId[body] = rule.classId // :70-96
			}
			return
		}
		if (SKIPPED_ORIGINS.includes(origin)) return
		for (const rule of RULES) {
			const body = nearest({ state, empire, rank: rule.rank })
			if (body < 0) continue
			const { bodies, deposits } = state.worlds
			bodies.classId[body] = rule.classId
			deposits.blockers[body] = [] // clear_blockers
			deposits.districtSlots[body] = DEPOSITS.slots({ size: bodies.size[body]!, blockers: [] })
		}
	})
}

export const INFERNAL_FORGER = { reroll }
