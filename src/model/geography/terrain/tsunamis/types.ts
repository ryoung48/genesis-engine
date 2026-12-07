import type {
	Quake,
	QuakeSetting,
} from "@/model/geography/terrain/earthquakes/types"
import type {
	Eruption,
	VolcanoSetting,
} from "@/model/geography/terrain/eruptions/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface Tsunami {
	cause: "quake" | "eruption"
	setting: QuakeSetting | VolcanoSetting
	region: number
	years: number
	size: number
	amplitudeM: number
	maxHeightM: number
	struckRegions: number
}

export interface GenesisTsunamis {
	events: Tsunami[]
	heightM: Float32Array
	depthM: Float32Array
	arrivalMin: Float32Array
	event: Int32Array
}

export interface ComputeTsunamisParams {
	mesh: SphereMesh
	elevationKm: Float32Array
	isLand: Uint8Array
	openWater: Uint8Array
	relief: Uint8Array
	quakes: Quake[]
	eruptions: Eruption[]
	planetRadiusKm: number
}

export interface EmptyTsunamisParams {
	numRegions: number
}
