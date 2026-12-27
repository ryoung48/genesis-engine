import type * as THREE from "three"
import type {
	PenPathParams,
	Shading,
} from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type {
	LocationIcon,
	LocationIconKind,
} from "@/ui/genesis/shared/location-display/types"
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

export interface PlainIconPart {
	path: string
	fill: "light" | "dark" | "muted" | "clear"
	outlined: boolean
}

export type SiteDrawings = Record<
	Exclude<LocationIconKind, SettlementIconKind | "small_town">,
	readonly SettlementIconPart[]
>

export interface SettlementTextureParams {
	icon: Omit<LocationIcon, "scale">
	parchment: boolean
}

export interface DrawIconParams {
	context: CanvasRenderingContext2D
	icon: SettlementTextureParams["icon"]
}

export interface DrawParams {
	icon: SettlementTextureParams["icon"]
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
