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

export interface Gate {
	upToKm: number
	techLevel: number
}

export interface GateYearParams {
	widthKm: number
	gateYears: readonly number[]
}

export interface RegionEdge {
	fromRegion: number
	toRegion: number
}
