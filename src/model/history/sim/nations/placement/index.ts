import { PLACEMENT_COUNTRIES } from "@/model/history/sim/nations/placement/countries"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"
import { PLACEMENT_PARTITION } from "@/model/history/sim/nations/placement/partition"
import { UNITS } from "@/model/shared/units"

const MAX_NATION_SPREAD_KM = 2000

function maxSpreadRad(planetRadiusKm: number | undefined): number {
	return MAX_NATION_SPREAD_KM / (planetRadiusKm ?? UNITS.defaultPlanetRadiusKm)
}

export const PLACEMENT = {
	maxSpreadRad,
	placeCountries: PLACEMENT_COUNTRIES.place,
	partitionRealms: PLACEMENT_PARTITION.partitionRealms,
	buildOpenComponents: PLACEMENT_FRONTIER.buildOpenComponents,
	nationPlacementScore: PLACEMENT_FRONTIER.nationPlacementScore,
}
