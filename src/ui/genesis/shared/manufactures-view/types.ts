import type { TradeProfiles } from "@/model/society/economy/trade-profile/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type ManufacturesView = "all" | `good:${string}`

export interface ManufacturesViewOption {
	value: ManufacturesView
	label: string
	rgb: [number, number, number] | null
}

export interface ProvinceCraftsParams {
	profiles: TradeProfiles
	province: number
}

export interface ProvinceGoodParams {
	profiles: TradeProfiles
	province: number
	filter: number | null
}

export interface TownLocationCheckParams {
	world: SerializedGenesisWorld
	province: number
	location: number
}
