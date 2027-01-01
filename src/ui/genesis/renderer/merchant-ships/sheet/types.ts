import type * as THREE from "three"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

interface SheetLevel {
	context: CanvasRenderingContext2D
	/** Width of one drawing in this picture. */
	tilePx: number
}

export interface DrawShipParams extends SheetLevel {
	look: SettlementStyle
}

export interface ShipSheet {
	/** The same picture in each size, largest first. */
	levels: SheetLevel[]
	texture: THREE.CanvasTexture
}
