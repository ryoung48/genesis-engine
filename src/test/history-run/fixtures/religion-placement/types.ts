import type { ReligionPlacement } from "@/model/history/sim/religion/placement/types"
import type { Route } from "@/model/society/infrastructure/transport/types"

export type ProvinceKind = "farm" | "herd" | "forager" | "empty"

export interface ProvinceSpec {
	kind: ProvinceKind
	// [JUSTIFICATION] Most provinces hold no town.
	urban?: number
	// [JUSTIFICATION] Fixtures that do not test culture borders keep one culture.
	culture?: number
	// [JUSTIFICATION] Fixtures that do not test folk families keep one heritage.
	heritage?: number
	// [JUSTIFICATION] Falls back to the fixture's leading tech level.
	techLevel?: number
	// [JUSTIFICATION] Provinces default to one step along the line.
	positionKm?: number
}

export interface LineFixtureParams {
	provinces: ProvinceSpec[]
	gapsAfter: number[]
	routes: Route[]
	leaderLevel: number
	seed: number
}

export interface FoundedPlacementParams {
	fixture: Omit<LineFixtureParams, "seed">
	founders: number
}

export interface CheckPlacementParams {
	provinceCount: number
	population: Float32Array
	forage: Float32Array
	placement: ReligionPlacement
}
