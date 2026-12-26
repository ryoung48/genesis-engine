export type VolcanoSetting =
	| "arc"
	| "andean"
	| "hotspot"
	| "continentalHotspot"
	| "rift"

export interface Eruption {
	volcano: number
	region: number
	setting: VolcanoSetting
	supervolcano: boolean
	years: number
	vei: number
}

export interface VolcanoVent {
	id: number
	region: number
	setting: VolcanoSetting
	supervolcano: boolean
}

export interface HistoryParams {
	vents: VolcanoVent[]
	planetRadiusKm: number
	seed: number
}

export interface DrawEruptionsParams {
	vent: VolcanoVent
	rates: Record<number, number>
	seed: number
}
