import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface RegionTimezoneParams {
	world: SerializedGenesisWorld
	region: number
}

export interface RegionMinutesParams extends RegionTimezoneParams {
	lonDeg: number
}
