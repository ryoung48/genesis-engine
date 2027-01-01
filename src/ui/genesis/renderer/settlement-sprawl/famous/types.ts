import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface FamousTown {
	id: number
	at: Vec3
	population: number
}

export interface FamousPlace<Fame extends string> {
	kind: Fame
	lonDeg: number
	latDeg: number
}

export interface FamousParams<Fame extends string> {
	towns: readonly FamousTown[]
	places: readonly FamousPlace<Fame>[]
}
