import type { LocationWorld } from "@/model/history/location-types/types"
import type { Route } from "@/model/society/infrastructure/transport/types"

export interface RoadLandmarksParams {
	world: Pick<
		LocationWorld,
		"locations" | "topography" | "rivers" | "elevation_km"
	>
	routes: readonly Route[]
}

export interface RoadLandmarks {
	// Region where a road tops the mountains in each location, or -1.
	pass: Int32Array
	// Region where a road crosses a major river in each location, or -1.
	crossing: Int32Array
}

export interface PathRunsParams {
	path: readonly number[]
	inside: (region: number) => boolean
	visit: (run: readonly number[]) => void
}
