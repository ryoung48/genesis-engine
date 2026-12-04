import type { WeatherBadge } from "@/ui/genesis/shared/weather-display/types"

export interface PlacedBadge {
	left: number
	top: number
	right: number
	bottom: number
}

export interface DrawBadgeParams {
	context: CanvasRenderingContext2D
	badge: WeatherBadge
	left: number
	top: number
	textWidth: number
}
