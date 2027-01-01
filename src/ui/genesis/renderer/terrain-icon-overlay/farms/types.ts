import type { PenPoint } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type { PlantGroup } from "@/ui/genesis/shared/terrain-icons/types"

export interface DrawFarmParams {
	context: CanvasRenderingContext2D
	/** Middle of the tile on the canvas. */
	center: PenPoint
	group: PlantGroup
	/** Strength of the hidden fill that keeps fields from being drawn over each other. */
	silhouetteAlpha: number
	/** Rolls the layout and the unevenness of the lines. */
	roll: () => number
}
