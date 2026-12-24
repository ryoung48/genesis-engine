import type {
	GalaxyColonies,
	MeasureCapitalLanesParams,
	PlaceColoniesParams,
	SurveySystemParams,
	SystemSurvey,
} from "@/model/celestial/galaxy/colonies/types"
import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"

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

function survey({
	galaxySeed,
	packed,
	systemIndex,
	isCapital,
}: SurveySystemParams): SystemSurvey {
	const { stars } = GALAXY_SYSTEMS.generate({
		galaxySeed,
		systemIndex,
		isCapital,
		packed,
		skipNaming: true,
	})
	const best: SystemSurvey = {
		starIndex: 0,
		bodyIndex: -1,
		moonIndex: -1,
		habitability: -1,
		hasRichBelt: false,
	}
	for (const [starIndex, star] of stars.entries())
		for (const [bodyIndex, body] of star.bodies.entries()) {
			if ((body.belt?.resourceRating ?? 0) >= RICH_BELT_RATING)
				best.hasRichBelt = true
			const worlds = [
				{ moonIndex: -1, world: body, isHomeworld: body.isMainWorld },
				...body.moons.map((moon, moonIndex) => ({
					moonIndex,
					world: moon,
					isHomeworld: false,
				})),
			]
			for (const { moonIndex, world, isHomeworld } of worlds) {
				if (isCapital && !isHomeworld) continue
				const habitability = world.habitability?.code ?? 0
				if (habitability <= best.habitability) continue
				best.starIndex = starIndex
				best.bodyIndex = bodyIndex
				best.moonIndex = moonIndex
				best.habitability = habitability
			}
		}
	return best
}

function place({
	galaxySeed,
	packed,
	ownership,
	capitals,
	techScale,
	adjOffset,
	adjList,
}: PlaceColoniesParams): GalaxyColonies {
	const lanes = measureCapitalLanes({ ownership, capitals, adjOffset, adjList })
	const sites = Array.from(capitals, (system) => ({
		system,
		...survey({ galaxySeed, packed, systemIndex: system, isCapital: true }),
	}))
	const capitalSystems = new Set(capitals)
	for (let system = 0; system < ownership.length; system++) {
		if (ownership[system]! < 0 || capitalSystems.has(system)) continue
		const site = survey({
			galaxySeed,
			packed,
			systemIndex: system,
			isCapital: false,
		})
		const required =
			MIN_HABITABILITY[techScale] +
			Math.floor(lanes[system]! / LANES_PER_HABITABILITY_POINT) -
			(site.hasRichBelt ? RICH_BELT_BONUS : 0)
		if (site.habitability >= required) sites.push({ system, ...site })
	}
	return {
		system: Int32Array.from(sites, (site) => site.system),
		nation: Int32Array.from(sites, (site) => ownership[site.system]!),
		starIndex: Uint8Array.from(sites, (site) => site.starIndex),
		bodyIndex: Int32Array.from(sites, (site) => site.bodyIndex),
		moonIndex: Int32Array.from(sites, (site) => site.moonIndex),
		habitability: Uint8Array.from(sites, (site) => site.habitability),
		lanesFromCapital: Uint16Array.from(sites, (site) => lanes[site.system]!),
	}
}

export const GALAXY_COLONIES = { place }
