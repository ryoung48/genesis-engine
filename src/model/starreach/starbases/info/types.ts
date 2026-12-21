import type { Condition, Part, PartLine } from "@/model/starreach/panels/parts/types"
import type { Starbase } from "@/model/starreach/starbases/types"

export type StationSection = { heading: string; parts: Part[] }

export type StationDetails = {
	condition: Condition[]
	stats: PartLine[]
	sections: StationSection[]
}

export type CountParams = { ids: readonly string[] }

export type StationRef = { starbase: Starbase }
