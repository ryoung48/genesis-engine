import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import type {
	HomeworldPopulationsParams,
	WorldPopulationParams,
} from "@/model/celestial/galaxy/population/types"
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

function ofWorld({
	diameterKm,
	landCoverage,
	habitability,
	techLevel,
}: WorldPopulationParams): number {
	const landArea =
		((diameterKm / ORBIT_BODY.earthDiameterKm) ** 2 * landCoverage) /
		EARTH_LAND_COVERAGE
	const climateQuality =
		Math.max(MIN_HABITABILITY, habitability) / EARTH_HABITABILITY
	return (
		TECH_LEVEL.worldPopulation({ leaderLevel: techLevel }) *
		landArea *
		climateQuality
	)
}

function ofHomeworlds({
	survey,
	capitals,
	techScale,
}: HomeworldPopulationsParams): Float64Array {
	const techLevel = TECH_LEVELS[techScale]
	return Float64Array.from(capitals, (system) => {
		const row = survey.row[system]!
		return ofWorld({
			diameterKm: survey.diameterKm[row]!,
			landCoverage: survey.landCoverage[row]!,
			habitability: survey.habitability[row]!,
			techLevel,
		})
	})
}

export const GALAXY_POPULATION = { ofWorld, ofHomeworlds }
