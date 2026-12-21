import { GRAPH } from "@/model/shared/graph"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { BODIES } from "@/model/starreach/generation/bodies"
import type { PassSpec, PickParams, StartParams } from "@/model/starreach/infernals/triangulation/types"

const PROJECT = "inf-origin-red-giant-triangulation"
const TAG = "red_giant_triangulation_system:"
const GAS_GIANT = "gas-giant"
const NO_OWNER = -1
const PASSES: PassSpec[] = [
	{ min: 4, max: 8, gas: true, owned: "free-or-mine" }, // events/infernals_1_events.txt:1669-1688: closest_system min_steps 4 max_steps 8, gas giant, unowned or ours
	{ min: 3, max: 7, gas: true, owned: "other" }, // 1694-1735: min_steps 3 max_steps 7, gas giant, owned by anyone but a fallen empire
	{ min: 2, max: 7, gas: false, owned: "other" }, // 1737-1765: min_steps 2 max_steps 7, any planet, owned by anyone but a fallen empire
]

function hasGas({ state, system }: { state: PickParams["state"]; system: number }): boolean {
	return BODIES.ofSystem({ state, system }).some((body) => state.worlds.bodies.classId[body] === GAS_GIANT)
}

function accepts({ state, empire, system, pass }: { state: PickParams["state"]; empire: number; system: number; pass: PassSpec }): boolean {
	if (FLAGS.value({ state, empire, flag: `${TAG}${system}` }) > 0) return false
	if (pass.gas && !hasGas({ state, system })) return false
	const owner = state.galaxy.systemOwner[system]!
	if (pass.owned === "free-or-mine") return owner === NO_OWNER || owner === empire
	const kind = owner === NO_OWNER ? "" : ACTOR_ROSTER.kindOf({ state, empire: owner })
	return owner !== NO_OWNER && kind !== "fallen" && kind !== "awakened"
}

function pick({ state, empire, dist, pass, rng }: PickParams): number {
	let best = -1
	let near: number[] = []
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		const steps = dist[system]!
		if (steps < pass.min || steps > pass.max || !accepts({ state, empire, system, pass })) continue
		if (best === -1 || steps < dist[best]!) {
			best = system
			near = [system]
		} else if (steps === dist[best]) near.push(system)
	}
	return best === -1 ? -1 : near[Math.floor(rng.random() * near.length)]!
}

function start({ state, empire, count }: StartParams): void {
	const home = state.galaxy.homes[empire]!
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [home], maxHops: galaxy.systemCount })
	const rng = EVENT_ROLLS.rng({ state, key: `triangulation:${empire}` })
	for (let index = 0; index < count; index++) {
		let target = -1
		for (const pass of PASSES) {
			target = pick({ state, empire, dist, pass, rng })
			if (target !== -1) break
		}
		if (target !== -1) FLAGS.raise({ state, empire, flag: `${TAG}${target}` })
		EVENT_PROJECTS.startStory({ state, empire, id: PROJECT, clues: 0, system: target === -1 ? home : target, body: -1 })
	}
}

export const INFERNAL_TRIANGULATION = { start }
