import type { Body, Strand } from "@/model/geography/distributed/bodies/types"
import type { TrackFrame } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface FramedStrand extends TrackFrame {
	strand: Strand
	distKm: Float32Array
	widthKm: Float32Array
}

export interface FrameStrandParams {
	mesh: SphereMesh
	strand: Strand
	reachKm: number
}

export interface FramedBody {
	body: Pick<Body, "weight" | "sizeKm">
	strands: FramedStrand[]
	limitKm: Float32Array
}

export interface FrameBodiesParams {
	mesh: SphereMesh
	bodies: Body[]
}

export interface Extra {
	inlandKm: Float32Array
	roomKm: Float32Array
}

export interface LevelParams {
	mesh: SphereMesh
	cells: number[]
	values: Float32Array
	area: number
}

export interface LevelsParams {
	mesh: SphereMesh
	framed: FramedBody[]
	owner: Int16Array
	values: Float32Array
	area: number
}

export interface SettleParams {
	mesh: SphereMesh
	framed: FramedBody[]
	outline: Outline
	inlandKm: Float32Array
	landCoverage: number
}

export interface OutlineParams {
	mesh: SphereMesh
	framed: FramedBody[]
	landCoverage: number
	extra: Extra
}

export interface Outline {
	owner: Int16Array
	apartKm: Float32Array
	stretched: Uint8Array
	inlandKm: Float32Array
	roomKm: Float32Array
}
