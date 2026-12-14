import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { Route } from "@/model/society/infrastructure/transport/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface CultureEdgesParams {
	provinces: GenesisProvinces
	r_xyz: Float32Array
	radiusKm: number
	topography: Uint8Array | null
	vegetation: Uint8Array | null
	coastal: Uint8Array
	riverVisible: Uint8Array
	// [JUSTIFICATION] Worlds without a way-of-life field have no livelihood boundary.
	wayOfLife?: WayOfLifeArrays
}

export interface FaithEdgesParams extends CultureEdgesParams {
	routes: Route[]
	inhabited: Uint8Array
}

export interface TravelEdges {
	adjOffset: Int32Array
	adjList: Int32Array
	cost: Float64Array
}

export interface EdgeFactorParams {
	from: number
	to: number
}

export interface BaseEdgesParams {
	params: CultureEdgesParams
	edgeFactor: (edge: EdgeFactorParams) => number
}

export interface RegionKmParams {
	params: CultureEdgesParams
	a: number
	b: number
}

export interface RouteLinksParams {
	params: FaithEdgesParams
	route: Route
}

export interface RouteLink {
	a: number
	b: number
	cost: number
}

export interface MergeLinksParams {
	base: TravelEdges
	links: RouteLink[]
}
