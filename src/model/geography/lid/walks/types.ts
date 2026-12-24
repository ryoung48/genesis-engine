import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface MoveParams {
	from: Vec3
	bearing: number
	km: number
}

export interface Walker {
	at: Vec3
	along: Vec3
}

export interface StrideParams extends Walker {
	km: number
}

export interface TowardParams {
	from: Vec3
	to: Vec3
}
