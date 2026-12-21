import type { MapSnapshot, SpeedIndex, StarreachRequest } from "@/model/starreach/worker-protocol/types"

export type ObserverParams = {
	map: MapSnapshot
	send: (request: StarreachRequest) => void
}

export type SpeedKeysParams = {
	paused: boolean
	onSpeed: (speedIndex: SpeedIndex) => void
	onPaused: (paused: boolean) => void
}
