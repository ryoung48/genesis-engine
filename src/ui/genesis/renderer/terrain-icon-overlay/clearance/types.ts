import type { IconTier } from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"

/** The fields that could cover an icon, listed by the cell the icon stands in. */
export interface FieldGrid {
	fields: IconTier
	cell: number
	near: ReadonlyMap<number, readonly number[]>
}

export interface ClearedParams {
	tier: IconTier
	grid: FieldGrid
}

export interface CellKeyParams {
	x: number
	y: number
	z: number
}
