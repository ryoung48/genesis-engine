import type { Vec3 } from "@/model/shared/math/vec3/types"

export type KnownMine = readonly [name: string, lonDeg: number, latDeg: number]

export interface MineRegionsParams {
	regionAt: (at: Vec3) => number
}
