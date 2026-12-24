import type { GalaxyColonies } from "@/model/celestial/galaxy/colonies/types"
import type {
	LaneNetwork,
	TechScale,
} from "@/model/celestial/galaxy/nations/types"
import type { GalaxySurvey } from "@/model/celestial/galaxy/survey/types"
import type { PackedGalaxyStars } from "@/model/celestial/galaxy/systems/types"

export type StationKind =
	| "mining"
	| "fuel"
	| "trade"
	| "military"
	| "science"
	| "habitat"
	| "independent"
	| "pirate"

export interface StationRules {
	miningRating: number
	/** Fuel stations keep at least this many lanes from any other stop. */
	fuelSpacing: number
	militarySpacing: number
	nationsPerTradeHub: number
	/** A nation is short of worlds when it has fewer than one colony for this
	 * many systems. */
	systemsPerColony: number
}

export interface PlaceStationsParams extends LaneNetwork {
	galaxySeed: number
	packed: PackedGalaxyStars
	r_edge: Uint8Array
	survey: GalaxySurvey
	colonies: GalaxyColonies
	ownership: Int32Array
	capitals: Int32Array
	nationSize: Int32Array
	techScale: TechScale
}

export interface StationSite {
	kind: StationKind
	system: number
}

export interface SpreadSitesParams extends LaneNetwork {
	kind: StationKind
	candidates: number[]
	occupied: number[]
	spacing: number
	limit: number
}

export interface MarkNearbyParams extends LaneNetwork {
	start: number
	lanes: number
	marked: Uint8Array
}

export interface MeasureTrafficParams extends LaneNetwork {
	ownership: Int32Array
	capitals: Int32Array
	settled: Int32Array
}

export interface ClaimDistanceParams extends LaneNetwork {
	ownership: Int32Array
}

export interface GalaxyStations {
	system: Int32Array
	/** Index into GALAXY_STATIONS.KINDS. */
	kind: Uint8Array
	/** -1 for independent stations and pirate havens. */
	nation: Int32Array
	starIndex: Uint8Array
	/** Position in the generated star's bodies, -1 when the station orbits the
	 * star itself. */
	bodyIndex: Int32Array
}
