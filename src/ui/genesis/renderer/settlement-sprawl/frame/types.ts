import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"

export interface FrameParams {
	/** Unit vector of the middle. */
	at: Vec3
	/** Unit vector that the view has at its top. */
	pole: Vec3
	/** How much wider than it is the view draws the ground here. */
	stretch: number
}

/** A flat sheet of ground, in house widths across and up the view. */
export interface Frame {
	pointAt: (point: TownPoint) => Vec3
	planeOf: (at: Vec3) => TownPoint
}
