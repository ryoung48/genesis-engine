import { GRAPH } from "@/model/shared/graph"
import type { AnyReachParams, ReachParams } from "@/model/starreach/ai/claims/targets/types"

const AI_CLAIM_REACH_JUMPS = 2

function distances({ state, empire }: AnyReachParams): Int32Array {
	const { galaxy } = state
	const sources: number[] = []
	galaxy.systemOwner.forEach((owner, system) => {
		if (owner === empire) sources.push(system)
	})
	return GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources, maxHops: AI_CLAIM_REACH_JUMPS }).dist
}

function reachable({ state, empire, target }: ReachParams): number[] {
	const dist = distances({ state, empire })
	const found: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === target && dist[system]! > 0) found.push(system)
	})
	return found
}

function reachableAny({ state, empire }: AnyReachParams): number[] {
	const dist = distances({ state, empire })
	const found: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner >= 0 && owner !== empire && dist[system]! > 0) found.push(system)
	})
	return found
}

export const AI_CLAIM_TARGETS = { AI_CLAIM_REACH_JUMPS, reachable, reachableAny }
