import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { Condition, Part, PartLine } from "@/model/starreach/panels/parts/types"

export type ShipGroup = {
	key: string
	name: string
	kind: ShipKind
	count: number
	condition: Condition[]
	stats: PartLine[]
	parts: Part[]
}

export type ClassParams = { empire: number; design: number }
