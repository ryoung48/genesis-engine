import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { WaterStretch } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type {
	House,
	TownGround,
	TownLayout,
	TownSite,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface Barge extends House {
	/** 1 where the river carries it to the right of the view, and -1 to the left. */
	heading: 1 | -1
}

export interface BargeReachParams {
	town: TownSite
	layout: TownLayout
}

export interface FloatParams {
	town: TownSite
	/** Barges of the larger towns nearby. */
	others: readonly Barge[]
	/** Rivers around the town. */
	streams: readonly WaterStretch[]
	ground: TownGround
	/** Ground without its rivers, which tells a river from the lake or sea it runs into. */
	coast: TownGround
	/** Whether nothing stands within some radians of a place. */
	clear: (params: ClearParams) => boolean
}

interface ClearParams {
	at: Vec3
	room: number
}

export interface FitParams extends Omit<FloatParams, "streams" | "others"> {
	stretch: WaterStretch
	size: number
}
