import type { LaneParams } from "./types"

export function surveyedLanes({ map, mask }: LaneParams) {
	const lanes = new Int32Array(map.laneCount * 2)
	let count = 0
	for (let i = 0; i < map.laneCount * 2; i += 2) {
		const a = map.lanes[i]!
		const b = map.lanes[i + 1]!
		if (!mask[a] && !mask[b]) continue
		lanes[count++] = a
		lanes[count++] = b
	}
	return lanes.subarray(0, count)
}
