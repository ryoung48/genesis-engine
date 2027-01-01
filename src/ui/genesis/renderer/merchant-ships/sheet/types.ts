import type * as THREE from "three"
import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

interface SheetLevel {
	context: CanvasRenderingContext2D
	/** Width of one drawing in this picture. */
	tilePx: number
}

export interface DrawShipParams extends SheetLevel {
	look: ShipName
}

export interface ShipSheet {
	/** The same picture in each size, largest first. */
	levels: SheetLevel[]
	texture: THREE.CanvasTexture
}

/** A style's own ship, or the one an era builds for everyone. */
export type ShipName = SettlementStyle | "ancient" | "industrial" | "modern"

export interface ShipParams {
	style: SettlementStyle
	era: Era
}
