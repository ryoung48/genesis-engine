import { SWELLS } from "@/model/geography/lid/swells"
import type {
	MoveParams,
	StrideParams,
	TowardParams,
	Walker,
} from "@/model/geography/lid/walks/types"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"

function move({ from, bearing, km }: MoveParams): Vec3 {
	const side = VEC3.unit(
		VEC3.cross({ a: from, b: Math.abs(from[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0] }),
	)
	return VEC3.rotateAbout({
		p: from,
		axis: VEC3.rotateAbout({ p: side, axis: from, angle: bearing }),
		angle: km / SWELLS.earthKm,
	})
}

function stride({ at, along, km }: StrideParams): Walker {
	const axis = VEC3.unit(VEC3.cross({ a: at, b: along }))
	const angle = km / SWELLS.earthKm
	return {
		at: VEC3.unit(VEC3.rotateAbout({ p: at, axis, angle })),
		along: VEC3.unit(VEC3.rotateAbout({ p: along, axis, angle })),
	}
}

function toward({ from, to }: TowardParams): Vec3 {
	return VEC3.unit(
		VEC3.cross({ a: VEC3.unit(VEC3.cross({ a: from, b: to })), b: from }),
	)
}

export const WALKS = { move, stride, toward }
