import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Walker } from "@/model/geography/lid/walks/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Strand {
	track: Track
	halfKm: number
}

export interface Belt {
	strands: Strand[]
}

export interface PlanBeltsParams extends LandShape {
	seed: number
}

export interface GrowBeltParams {
	rng: () => number
	centre: Vec3
	areaKm2: number
}

export interface BeltFieldParams {
	mesh: SphereMesh
	belts: Belt[]
}

export interface BeltField {
	insideKm: Float32Array
	nearShare: Float32Array
	along: Float32Array
}

export interface StrandParams {
	rng: () => number
	from: Walker
	lengthKm: number
	halfKm: number
}

export interface WidthParams {
	along: number
	lengthKm: number
}

export interface StraysParams {
	rng: () => number
	belts: Belt[]
	count: number
	sizeVariety: number
	areaKm2: number
}

export interface InlandFoldsParams {
	seed: number
	landCoverage: number
	belts: Belt[]
}

export interface GuideParams extends BeltFieldParams {
	field: BeltField
}
