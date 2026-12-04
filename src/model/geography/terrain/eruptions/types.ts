export type VolcanoSetting = "arc" | "andean" | "hotspot" | "continentalHotspot"

export interface Eruption {
	years: number
	vei: number
}

export interface Volcano {
	id: number
	region: number
	setting: VolcanoSetting
	supervolcano: boolean
	last: Eruption
	next: Eruption
	largestPastVei: number | null
}

export interface VolcanoVent {
	id: number
	region: number
	setting: VolcanoSetting
	supervolcano: boolean
}

export interface CatalogParams {
	vents: VolcanoVent[]
	planetRadiusKm: number
	seed: number
}

export interface DrawVolcanoParams {
	vent: VolcanoVent
	rates: Record<number, number>
	seed: number
}
