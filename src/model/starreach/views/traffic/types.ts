import type { GameState } from "@/model/starreach/state/types"
import type { ViewTarget } from "@/model/starreach/worker-protocol/types"

export type FleetTracks = {
	data: Float32Array
}

export type TrafficParams = {
	state: GameState
	view: ViewTarget
	surveyed: Uint8Array
}

export type PowerEntry = { month: number; ships: number; power: number }
