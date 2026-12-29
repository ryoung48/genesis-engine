import type { Vec3 } from "@/model/shared/math/vec3/types"

export type CompassPoint = "north" | "east" | "south" | "west"

export interface TravelParams {
	from: Vec3
	toward: CompassPoint
	km: number
	radiusKm: number
}
