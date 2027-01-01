import type {
	IconTier,
	TerrainIconView,
} from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import type { FarmTowns } from "@/ui/genesis/shared/farmland/types"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"

export interface IconWorkerRequest {
	/** The world to place icons on, or null for the one sent last. */
	source: TerrainIconSource | null
	view: TerrainIconView
	/** Places the fields of these towns instead of the terrain icons. */
	towns: FarmTowns | null
}

/**
 * One tier at a time, then, once all have been sent, the sizes at which fields cover the icons placed earlier for the same view: one array
 * for each of their tiers, or none after placing icons.
 */
export type IconWorkerResponse =
	| { tier: IconTier }
	| { cleared: Float32Array[] }

export interface PlaceInWorkerParams {
	source: TerrainIconSource
	view: TerrainIconView
	towns: FarmTowns | null
	onTier: (tier: IconTier) => void
}
