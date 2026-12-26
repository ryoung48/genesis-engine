import type { WaveField } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface DomeForm {
	at: Vec3
	axis: Vec3
	stretch: number
	reachKm: number
	peakKm: number
}

export interface DomeShape {
	warpKm: number
	warpAmp: number
	ruggedKm: number
	ruggedAmp: number
	gateShare: number
}

export interface RaiseDomesParams {
	mesh: SphereMesh
	domes: DomeForm[]
	inlandKm: Float32Array
	relief: WaveField
	rough: number
	shape: DomeShape
}

export interface RaisedDomes {
	liftKm: Float32Array
	domeOf: Int16Array
}
