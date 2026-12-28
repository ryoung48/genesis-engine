import type { LegendScale, Rgb } from "@/ui/genesis/shared/map-legend/types"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"

export interface ScaleParams {
	/** Values from low to high, drawn evenly spaced. */
	ticks: readonly number[]
	label: (value: number) => string
	color: (value: number) => Rgb
}

export interface TitledScale {
	title: string
	scale: LegendScale
}

export interface ElevationScaleParams {
	mode: "terrain" | "terrainAtlas" | "terrainRed" | "landHeightmap"
	unitSystem: UnitSystem
}
