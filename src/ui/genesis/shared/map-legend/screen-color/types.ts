import type { MapLegend, Rgb } from "@/ui/genesis/shared/map-legend/types"

export interface ScreenColorInput {
	color: Rgb
	parchment: boolean
}

export interface ScreenLegendInput {
	legend: MapLegend
	parchment: boolean
}
