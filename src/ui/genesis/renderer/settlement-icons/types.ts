import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type { LocationIcon } from "@/ui/genesis/shared/location-display/types"

export interface SettlementIconPart {
	path: string
	fill: "paper" | "roof"
	shading?: Shading
}

export interface PlainIconPart {
	path: string
	fill: "light" | "dark" | "muted" | "clear"
	outlined: boolean
}

export interface SettlementTextureParams {
	icon: Omit<LocationIcon, "scale">
	parchment: boolean
}

export interface DrawIconParams {
	context: CanvasRenderingContext2D
	icon: SettlementTextureParams["icon"]
}
