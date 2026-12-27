import type { LocationWorld } from "@/model/history/location-types/types"
import type { WorldFrame } from "@/model/history/world-frame/types"

export type Rivalry = "friendly" | "rival" | "war"

export interface RivalryOfParams {
	a: number
	b: number
}

export interface BorderRivalsParams {
	frame: WorldFrame
	locations: LocationWorld["locations"]
}

export interface BorderRivals {
	// Worst neighbouring nation of each location: -1 where none is a rival.
	rival: Int32Array
	// 1 where that nation is at war with the location's own.
	war: Uint8Array
}
