import type { PackedGalaxyStars } from "@/model/celestial/galaxy/systems/types"

export interface SurveyParams {
	galaxySeed: number
	packed: PackedGalaxyStars
	systems: number[]
	capitals: Int32Array
}

/** One row per surveyed system. A body index is a position in the generated
 * star's bodies, -1 when the system has nothing of that kind. */
export interface GalaxySurvey {
	/** Row of each system, -1 for systems that were not surveyed. */
	row: Int32Array
	worldStar: Uint8Array
	worldBody: Int32Array
	/** -1 when the best world is a planet rather than a moon. */
	worldMoon: Int32Array
	habitability: Uint8Array
	diameterKm: Float64Array
	landCoverage: Float64Array
	beltStar: Uint8Array
	beltBody: Int32Array
	beltRating: Uint8Array
	giantStar: Uint8Array
	giantBody: Int32Array
}
