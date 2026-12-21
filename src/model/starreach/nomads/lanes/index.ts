import type { SystemRef } from "@/model/starreach/nomads/types"

function neighbors({ state, system }: SystemRef): number[] {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return Array.from(laneAdjList.subarray(laneAdjOffset[system]!, laneAdjOffset[system + 1]!))
}

export const NOMAD_LANES = { neighbors }
