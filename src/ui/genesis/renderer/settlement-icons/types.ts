import type { LocationIcon } from "@/ui/genesis/shared/location-display/types"

// What is drawn, whatever its size on the map.
export type LocationMark = Omit<LocationIcon, "scale">

export interface SettlementIconPart {
	path: string
	// Radius of a circle about the middle, which the pen draws as a loop. Null for other shapes.
	round: number | null
	fill: "light" | "dark" | "muted" | "clear"
	outlined: boolean
}

export interface DrawIconParams {
	context: CanvasRenderingContext2D
	icon: LocationMark
}
