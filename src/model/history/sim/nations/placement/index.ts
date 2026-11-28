import { PLACEMENT_COUNTRIES } from "@/model/history/sim/nations/placement/countries"
import { PLACEMENT_PARTITION } from "@/model/history/sim/nations/placement/partition"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"
export const PLACEMENT = {
	placeCountries: PLACEMENT_COUNTRIES.place,
	partitionRealms: PLACEMENT_PARTITION.partitionRealms,
	buildOpenComponents: PLACEMENT_FRONTIER.buildOpenComponents,
	nationPlacementScore: PLACEMENT_FRONTIER.nationPlacementScore,
}
