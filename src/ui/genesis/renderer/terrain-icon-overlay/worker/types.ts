import type {
	IconTier,
	TerrainIconView,
} from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"

export interface IconWorkerRequest {
	/** The world to place icons on, or null for the one sent last. */
	source: TerrainIconSource | null
	view: TerrainIconView
}

/** One tier at a time; null once all have been sent. */
export type IconWorkerResponse = IconTier | null

export interface PlaceInWorkerParams {
	source: TerrainIconSource
	view: TerrainIconView
	onTier: (tier: IconTier) => void
}
