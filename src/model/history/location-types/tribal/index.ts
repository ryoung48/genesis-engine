import type { TribalLandParams } from "@/model/history/location-types/tribal/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

// Land of a tribal nation, or of nobody.
function holds({ frame, province }: TribalLandParams): boolean {
	const nation = frame.nations.get(frame.provinceNation[province])
	return !nation || GOVERNMENT_CATALOG.familyOf(nation.government) === "tribal"
}

export const LOCATION_TRIBAL = { holds }
