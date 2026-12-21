import type { DesignStats, WeaponGroup } from "@/model/starreach/designs/stats/types"
import type { FallenDesignRow, ShipClassRow } from "@/model/starreach/tables/types"

export type BuildParams = {
	row: FallenDesignRow
	ship: ShipClassRow
}

export type ImportedDesign = {
	weapons: WeaponGroup[]
	craft: WeaponGroup[]
	stats: DesignStats
}

export type RowParams = {
	id: string
}
