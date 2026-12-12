import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"

export interface PlacedBadge {
	left: number
	top: number
	right: number
	bottom: number
}

export interface DrawBadgeParams {
	context: CanvasRenderingContext2D
	badge: MapBadge
	left: number
	top: number
	textWidth: number
}
