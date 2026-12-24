import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import type {
	ColonyAgesParams,
	ColonyGrowthParams,
	ColonyPopulationsParams,
	StationPopulationsParams,
	SurveyedPopulationParams,
	WorldPopulationParams,
} from "@/model/celestial/galaxy/population/types"
import { GALAXY_STATIONS } from "@/model/celestial/galaxy/stations"
import type { StationKind } from "@/model/celestial/galaxy/stations/types"
import { ORBIT_BODY } from "@/model/celestial/orbit-body"
import { RNG } from "@/model/shared/random/rng"
import { TECH_LEVEL } from "@/model/society/tech-level"

const TECH_LEVELS: Record<TechScale, number> = {
	"early-ftl": 10,
	"established-ftl": 11,
	"mature-ftl": 12,
}
const EARTH_LAND_COVERAGE = 0.3
const EARTH_HABITABILITY = 10
const MIN_HABITABILITY = 1
const FIRST_COLONY_AGE_YEARS: Record<TechScale, number> = {
	"early-ftl": 90,
	"established-ftl": 350,
	"mature-ftl": 700,
}
const REMOTE_AGE_LOSS = 0.7
const AGE_JITTER = 0.3
const FOUNDERS = 40_000
const BOOM_POPULATION = 1_000_000
const BOOM_GROWTH = 0.1
const STEADY_GROWTH = 0.023
const NEAR_CAPITAL_LANES = 4
// People per station, except habitats: a share of the nation's homeworld.
const STATION_POPULATIONS: Record<StationKind, { min: number; max: number }> = {
	mining: { min: 10_000, max: 200_000 },
	fuel: { min: 100, max: 5_000 },
	trade: { min: 1_000_000, max: 10_000_000 },
	military: { min: 100, max: 5_000 },
	science: { min: 100, max: 5_000 },
	habitat: { min: 0.001, max: 0.005 },
	independent: { min: 10_000, max: 200_000 },
	pirate: { min: 1_000, max: 20_000 },
}
const MEGASTRUCTURES = new Set<StationKind>(["trade", "habitat"])
const MEGASTRUCTURE_SCALE: Record<TechScale, number> = {
	"early-ftl": 0.1,
	"established-ftl": 1,
	"mature-ftl": 1,
}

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

function ofSurveyedWorld({
	survey,
	row,
	techScale,
}: SurveyedPopulationParams): number {
	return ofWorld({
		diameterKm: survey.diameterKm[row]!,
		landCoverage: survey.landCoverage[row]!,
		habitability: survey.habitability[row]!,
		techLevel: TECH_LEVELS[techScale],
	})
}

function rollColonyAges({
	colonies,
	capitals,
	techScale,
	seed,
}: ColonyAgesParams): Float64Array {
	const rng = RNG.createRng({ seed: seed ^ 0xc0104e })
	const farthest = new Float64Array(capitals.length)
	colonies.nation.forEach((nation, colony) => {
		farthest[nation] = Math.max(
			farthest[nation]!,
			colonies.lanesFromCapital[colony]!,
		)
	})
	return Float64Array.from(colonies.nation, (nation, colony) => {
		const remoteness =
			colonies.lanesFromCapital[colony]! / Math.max(1, farthest[nation]!)
		return (
			FIRST_COLONY_AGE_YEARS[techScale] *
			(1 - REMOTE_AGE_LOSS * remoteness) *
			rng.uniform(1 - AGE_JITTER, 1)
		)
	})
}

function growColony({
	ageYears,
	lanesFromCapital,
	capacity,
}: ColonyGrowthParams): number {
	const limit = Math.max(FOUNDERS, capacity)
	const boom = Math.min(BOOM_POPULATION, limit)
	const boomYears = Math.log(boom / FOUNDERS) / Math.log(1 + BOOM_GROWTH)
	const isNear = lanesFromCapital <= NEAR_CAPITAL_LANES
	if (isNear && ageYears < boomYears)
		return FOUNDERS * (1 + BOOM_GROWTH) ** ageYears
	const start = isNear ? boom : FOUNDERS
	const years = isNear ? ageYears - boomYears : ageYears
	return limit / (1 + (limit / start - 1) * (1 + STEADY_GROWTH) ** -years)
}

function ofColonies({
	survey,
	colonies,
	capitals,
	techScale,
	seed,
}: ColonyPopulationsParams): Float64Array {
	const ages = rollColonyAges({ colonies, capitals, techScale, seed })
	return Float64Array.from(colonies.system, (system, colony) => {
		const capacity = ofSurveyedWorld({
			survey,
			row: survey.row[system]!,
			techScale,
		})
		if (colony < capitals.length) return capacity
		return growColony({
			ageYears: ages[colony]!,
			lanesFromCapital: colonies.lanesFromCapital[colony]!,
			capacity,
		})
	})
}

function ofStations({
	stations,
	colonyPopulation,
	techScale,
	seed,
}: StationPopulationsParams): Float64Array {
	const rng = RNG.createRng({ seed: seed ^ 0x57a7e5 })
	return Float64Array.from(stations.kind, (code, station) => {
		const kind = GALAXY_STATIONS.KINDS[code]!
		const { min, max } = STATION_POPULATIONS[kind]
		const rolled = min * (max / min) ** rng.random()
		const people =
			kind === "habitat"
				? rolled * colonyPopulation[stations.nation[station]!]!
				: rolled
		return MEGASTRUCTURES.has(kind)
			? people * MEGASTRUCTURE_SCALE[techScale]
			: people
	})
}

export const GALAXY_POPULATION = { ofWorld, growColony, ofColonies, ofStations }
