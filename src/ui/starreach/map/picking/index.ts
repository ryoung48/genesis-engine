import type { NearestParams } from "@/ui/starreach/map/picking/types"

const NONE = -1

function nearest({ positions, x, y, radius }: NearestParams): number {
	let best = NONE
	let bestSquared = radius * radius
	for (let system = 0; system < positions.length / 2; system++) {
		const dx = positions[system * 2]! - x
		const dy = positions[system * 2 + 1]! - y
		const squared = dx * dx + dy * dy
		if (squared <= bestSquared) {
			best = system
			bestSquared = squared
		}
	}
	return best
}

export const PICKING = { NONE, nearest }
