import type {
	IconPlacement,
	TerrainIconView,
} from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"

export interface IconWorkerRequest {
	/** The world to place icons on, or null for the one sent last. */
	source: TerrainIconSource | null
	view: TerrainIconView
}

export type IconWorkerResponse = IconPlacement

export interface PlaceInWorkerParams {
	source: TerrainIconSource
	view: TerrainIconView
}
