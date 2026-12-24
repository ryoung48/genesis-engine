import type {
	GalaxyColonies,
	MeasureCapitalLanesParams,
	PlaceColoniesParams,
} from "@/model/celestial/galaxy/colonies/types"
import type { TechScale } from "@/model/celestial/galaxy/nations/types"

const MIN_HABITABILITY: Record<TechScale, number> = {
	"early-ftl": 7,
	"established-ftl": 5,
	"mature-ftl": 3,
}
const LANES_PER_HABITABILITY_POINT = 4
const RICH_BELT_RATING = 10
const RICH_BELT_BONUS = 1

function measureCapitalLanes({
	ownership,
	capitals,
	adjOffset,
	adjList,
}: MeasureCapitalLanesParams): Int32Array {
	const lanes = new Int32Array(ownership.length).fill(-1)
	const queue = Array.from(capitals)
	for (const capital of capitals) lanes[capital] = 0
	for (let head = 0; head < queue.length; head++) {
		const system = queue[head]!
		for (let edge = adjOffset[system]!; edge < adjOffset[system + 1]!; edge++) {
			const neighbor = adjList[edge]!
			if (lanes[neighbor]! >= 0 || ownership[neighbor] !== ownership[system])
				continue
			lanes[neighbor] = lanes[system]! + 1
			queue.push(neighbor)
		}
	}
	return lanes
}

function place({
	survey,
	ownership,
	capitals,
	techScale,
	adjOffset,
	adjList,
}: PlaceColoniesParams): GalaxyColonies {
	const lanes = measureCapitalLanes({ ownership, capitals, adjOffset, adjList })
	const capitalSystems = new Set(capitals)
	const systems = Array.from(capitals)
	for (let system = 0; system < ownership.length; system++) {
		if (ownership[system]! < 0 || capitalSystems.has(system)) continue
		const row = survey.row[system]!
		const required =
			MIN_HABITABILITY[techScale] +
			Math.floor(lanes[system]! / LANES_PER_HABITABILITY_POINT) -
			(survey.beltRating[row]! >= RICH_BELT_RATING ? RICH_BELT_BONUS : 0)
		if (survey.habitability[row]! >= required) systems.push(system)
	}
	const rows = systems.map((system) => survey.row[system]!)
	return {
		system: Int32Array.from(systems),
		nation: Int32Array.from(systems, (system) => ownership[system]!),
		starIndex: Uint8Array.from(rows, (row) => survey.worldStar[row]!),
		bodyIndex: Int32Array.from(rows, (row) => survey.worldBody[row]!),
		moonIndex: Int32Array.from(rows, (row) => survey.worldMoon[row]!),
		habitability: Uint8Array.from(rows, (row) => survey.habitability[row]!),
		lanesFromCapital: Uint16Array.from(systems, (system) => lanes[system]!),
	}
}

export const GALAXY_COLONIES = { place }
