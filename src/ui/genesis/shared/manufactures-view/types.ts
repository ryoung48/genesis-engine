import type { Manufactures } from "@/model/society/economy/manufactures/types"

export type ManufacturesView = "all" | `good:${string}`

export interface ManufacturesViewOption {
	value: ManufacturesView
	label: string
	rgb: [number, number, number] | null
}

export interface ProvinceGoodParams {
	manufactures: Manufactures
	province: number
	filter: number | null
}

export interface TownLocationCheckParams {
	manufactures: Manufactures
	province: number
	location: number
}
