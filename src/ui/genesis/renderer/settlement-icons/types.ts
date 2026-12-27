import type * as THREE from "three"
import type {
	PenPathParams,
	Shading,
} from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type { SettlementLook } from "@/ui/genesis/shared/settlement-styles/types"

export type SettlementIconKind = "town" | "capital"

export interface SettlementIconPart {
	path: string
	fill: "paper" | "roof" | "door" | "none"
	shading: Shading | null
}

/** Parts drawn at `scale` about the middle of the icon, then lifted. */
export interface SettlementIconLayer {
	parts: readonly SettlementIconPart[]
	scale: number
	lift: number
}

export interface SettlementIconKey extends SettlementLook {
	kind: SettlementIconKind
}

export interface FitParams {
	marker: THREE.Object3D
	/** Zoom against the whole-world view. */
	magnification: number
}

export interface DrawParams {
	key: SettlementIconKey
	/** Width of the drawing in pixels. */
	size: number
}

export interface CoverParams extends PenPathParams {
	color: string
}

export interface PlaceLayerParams {
	context: CanvasRenderingContext2D
	layer: SettlementIconLayer
}

export interface ApplySettlementIconsParams {
	group: THREE.Group
	/** By the province or settlement index that the markers carry. */
	looks: readonly SettlementLook[]
}
