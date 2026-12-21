import { GALAXY_TOPOLOGY } from "@/model/celestial/galaxy/topology"
import type { StateRef, CrossParams, CutParams, LaneParams, RebuildParams } from "@/model/starreach/world-change/lanes/types"

function has({ state, a, b }: LaneParams): boolean {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	for (let k = laneAdjOffset[a]!; k < laneAdjOffset[a + 1]!; k++) if (laneAdjList[k] === b) return true
	return false
}

function rebuild({ state, lanes }: RebuildParams): void {
	const { galaxy } = state
	galaxy.lanes = lanes
	galaxy.laneCount = lanes.length / 2
	const { laneAdjOffset, laneAdjList } = GALAXY_TOPOLOGY.buildLaneCSR({ lanes, numSystems: galaxy.systemCount })
	galaxy.laneAdjOffset = laneAdjOffset
	galaxy.laneAdjList = laneAdjList
}

function add({ state, a, b }: LaneParams): boolean {
	const { galaxy } = state
	if (a === b || a < 0 || b < 0 || a >= galaxy.systemCount || b >= galaxy.systemCount || has({ state, a, b })) return false
	const lanes = new Int32Array(galaxy.laneCount * 2 + 2)
	lanes.set(galaxy.lanes.subarray(0, galaxy.laneCount * 2))
	lanes[galaxy.laneCount * 2] = a
	lanes[galaxy.laneCount * 2 + 1] = b
	rebuild({ state, lanes })
	return true
}

function crosses({ from, to, a, b }: CrossParams): boolean {
	return (from === a && to === b) || (from === b && to === a)
}

function cutRoutes({ state, a, b }: CutParams): void {
	for (const fleet of state.fleets.fleets) {
		for (let step = 0; step < fleet.route.length; step++) {
			const from = step === 0 ? fleet.system : fleet.route[step - 1]!.system
			if (!crosses({ from, to: fleet.route[step]!.system, a, b })) continue
			if (step === 0 && fleet.travelLeft > 0) continue
			fleet.route = fleet.route.slice(0, step)
			if (step === 0) fleet.travelLeft = 0
			else fleet.route[step - 1]!.stop = true
			break
		}
	}
}

function remove({ state, a, b }: LaneParams): boolean {
	const { galaxy } = state
	if (!has({ state, a, b })) return false
	const kept: number[] = []
	for (let lane = 0; lane < galaxy.laneCount; lane++) {
		const from = galaxy.lanes[lane * 2]!
		const to = galaxy.lanes[lane * 2 + 1]!
		if (!crosses({ from, to, a, b })) kept.push(from, to)
	}
	rebuild({ state, lanes: Int32Array.from(kept) })
	state.actors.bypasses = state.actors.bypasses.filter((entry) => !crosses({ from: entry.a, to: entry.b, a, b }))
	cutRoutes({ state, a, b })
	return true
}

function resize({ state }: StateRef): void {
	rebuild({ state, lanes: state.galaxy.lanes.subarray(0, state.galaxy.laneCount * 2) })
}

export const WORLD_LANES = { has, add, remove, resize }
