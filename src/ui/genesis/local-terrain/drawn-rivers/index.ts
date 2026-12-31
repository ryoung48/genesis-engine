import type { DrawnRiver } from "@/model/geography/terrain/local-terrain/types"
import { RIVER_LINE } from "@/model/geography/terrain/rivers/line"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import type { DrawnRiversWorld } from "@/ui/genesis/local-terrain/drawn-rivers/types"
import { RIVER_COURSE } from "@/ui/genesis/renderer/river-course"

const positionKey = ([lon, lat]: RiverVertex) => `${lon},${lat}`

// The globe's rivers along the very curves it draws them on. A strand carries no region of its own, so the region rides
// in the slot for the river's regime
function of(world: DrawnRiversWorld): DrawnRiver[] {
	const { lines, minFlow, maxFlow, flow } = world.rivers
	const regionAt = new Map<string, number>()
	for (let region = 0; region < world.mesh.numRegions; region++) {
		if (flow[region] <= 0 && !world.rivers.lakeKind[region]) continue
		const vertex = RIVER_LINE.vertex({
			mesh: world.mesh,
			region,
			flow: 0,
			elevation: world.elevation,
			regime: 0,
		})
		regionAt.set(positionKey(vertex), region)
	}
	// A line can end in the sea, which carries no flow; it keeps the region before
	const withRegions = lines.map((line) => {
		let last = regionAt.get(positionKey(line[0])) ?? 0
		return line.map((vertex): RiverVertex => {
			last = regionAt.get(positionKey(vertex)) ?? last
			return [vertex[0], vertex[1], vertex[2], vertex[3], last]
		})
	})
	const least = Math.log(1 + minFlow)
	const range = Math.log(1 + maxFlow) - least
	return RIVER_COURSE.trace({ lines: withRegions, minFlow, maxFlow }).map(
		({ points, sizes, regimes }) => ({
			points,
			flows: sizes.map((size) => Math.exp(least + size * range) - 1),
			regions: regimes,
		}),
	)
}

export const DRAWN_RIVERS = { of }
