import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type {
	CompassPoint,
	TravelParams,
} from "@/ui/genesis/local-terrain/travel/types"

const POINTS: readonly CompassPoint[] = ["north", "east", "south", "west"]

function to({ from, toward, km, radiusKm }: TravelParams): Vec3 {
	const up = VEC3.unit(from)
	const level = Math.hypot(up[0], up[1])
	const east: Vec3 =
		level > 1e-6 ? [-up[1] / level, up[0] / level, 0] : [1, 0, 0]
	const north = VEC3.cross({ a: up, b: east })
	const way = toward === "north" || toward === "south" ? north : east
	const sign = toward === "north" || toward === "east" ? 1 : -1
	return VEC3.rotateAbout({
		p: up,
		axis: VEC3.cross({ a: up, b: way }),
		angle: (sign * km) / radiusKm,
	})
}

export const TRAVEL = { points: POINTS, to }
