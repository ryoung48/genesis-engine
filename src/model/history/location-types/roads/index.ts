import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import type {
	PathRunsParams,
	RoadLandmarks,
	RoadLandmarksParams,
} from "@/model/history/location-types/roads/types"
import { TRANSPORT } from "@/model/society/infrastructure/transport"

const MOUNTAINS = CLASSIFICATION.genesisTopographyLabels.indexOf("mountains")
// A road that stays by the river for longer follows its bank.
const CROSSING_REGIONS = 2

// Visits every stretch of the path that lies inside with the path leaving it at both ends.
function runs({ path, inside, visit }: PathRunsParams): void {
	let start = -1
	for (let i = 0; i < path.length; i++) {
		if (inside(path[i])) {
			if (start < 0) start = i
			continue
		}
		if (start > 0) visit(path.slice(start, i))
		start = -1
	}
}

function landmarks({ world, routes }: RoadLandmarksParams): RoadLandmarks {
	const { count, regionLocation } = world.locations
	const pass = new Int32Array(count).fill(-1)
	const crossing = new Int32Array(count).fill(-1)
	for (const { kind, pathRegions } of routes) {
		if (kind === TRANSPORT.ROUTE_SEA) continue
		runs({
			path: pathRegions,
			inside: (region) => world.topography[region] === MOUNTAINS,
			visit: (run) => {
				const top = run.reduce((a, b) =>
					world.elevation_km[b] > world.elevation_km[a] ? b : a,
				)
				const location = regionLocation[top]
				if (location >= 0) pass[location] = top
			},
		})
		runs({
			path: pathRegions,
			inside: (region) => world.rivers.visible[region] === 1,
			visit: (run) => {
				const location = regionLocation[run[0]]
				if (run.length <= CROSSING_REGIONS && location >= 0)
					crossing[location] = run[0]
			},
		})
	}
	return { pass, crossing }
}

export const LOCATION_ROADS = { landmarks }
