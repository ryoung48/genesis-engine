import type { LocationWorld } from "@/model/history/location-types/types"

export interface LocationGroundParams {
	world: LocationWorld
}

export interface LocationGround {
	// Share of the province's countryside each location can feed; sums to 1 over a province.
	ruralShare: Float32Array
	// Mean habitability of the location's land.
	quality: Float32Array
	// Best region to live in.
	homestead: Int32Array
	summit: Int32Array
}
