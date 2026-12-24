import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import type {
	HomeworldPopulationsParams,
	WorldPopulationParams,
} from "@/model/celestial/galaxy/population/types"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"
import { ORBIT_BODY } from "@/model/celestial/orbit-body"
import { TECH_LEVEL } from "@/model/society/tech-level"

const TECH_LEVELS: Record<TechScale, number> = {
	"early-ftl": 10,
	"established-ftl": 11,
	"mature-ftl": 12,
}
const EARTH_LAND_COVERAGE = 0.3
const EARTH_HABITABILITY = 10
const MIN_HABITABILITY = 1

function ofWorld({ world, techLevel }: WorldPopulationParams): number {
	const landArea =
		((world.diameterKm / ORBIT_BODY.earthDiameterKm) ** 2 *
			world.landCoverage) /
		EARTH_LAND_COVERAGE
	const climateQuality =
		Math.max(MIN_HABITABILITY, world.habitability?.code ?? 0) /
		EARTH_HABITABILITY
	return (
		TECH_LEVEL.worldPopulation({ leaderLevel: techLevel }) *
		landArea *
		climateQuality
	)
}

function ofHomeworlds({
	galaxySeed,
	packed,
	capitals,
	colonies,
	techScale,
}: HomeworldPopulationsParams): Float64Array {
	const techLevel = TECH_LEVELS[techScale]
	return Float64Array.from(capitals, (systemIndex, nation) => {
		const { stars } = GALAXY_SYSTEMS.generate({
			galaxySeed,
			systemIndex,
			isCapital: true,
			packed,
			skipNaming: true,
		})
		const world =
			stars[colonies.starIndex[nation]!]!.bodies[colonies.bodyIndex[nation]!]!
		return ofWorld({ world, techLevel })
	})
}

export const GALAXY_POPULATION = { ofWorld, ofHomeworlds }
