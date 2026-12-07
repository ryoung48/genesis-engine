import type {
	MigrationParams,
	WalkGraph,
} from "@/model/society/migration/types"

export interface Crossing {
	destination: number
	widthKm: number
	nearKm: number
	farKm: number
}

export interface BuildParams
	extends Pick<
		MigrationParams,
		"provinces" | "mesh" | "isLand" | "planetRadiusKm"
	> {
	walk: WalkGraph
	originKm: Float64Array
	homelandRadiusKm: number
}

export interface CrossingsKernelParams
	extends Pick<BuildParams, "planetRadiusKm" | "homelandRadiusKm"> {
	start: number
	end: number
	// Provinces with at least one desolate walking neighbour.
	sources: Int32Array
	seeds: Int32Array
	desolate: Uint8Array
	regionProvince: Int32Array
	walkOffset: Int32Array
	walkList: Int32Array
	meshOffset: Int32Array
	meshList: Int32Array
	r_xyz: Float32Array
	isLand: Uint8Array
	desolateCell: Uint8Array
	shoreOffset: Int32Array
	shoreList: Int32Array
	originKm: Float64Array
	records: Float64Array
	first: Int32Array
	found: Int32Array
	used: Int32Array
}

export interface Gate {
	upToKm: number
	leaderLevel: number
}

export interface GateYearParams {
	widthKm: number
	gateYears: readonly number[]
}

export interface RegionEdge {
	fromRegion: number
	toRegion: number
}
