import type { Outline } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit/types"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"

/** A passing road in the town's own frame. */
export interface TownRoad {
	id: number
	first: number
	path: TownPath
}

export interface EntriesParams {
	outline: Outline
	roads: readonly TownRoad[]
}

export interface OutsideParams {
	outline: Outline
	road: TownRoad
}

/** A road crossing the edge of the town. */
export interface Entry {
	id: number
	/** Way along the road that leads out of the town. */
	out: 1 | -1
	/** Where the road crosses the edge. */
	at: TownPoint
	/** Ray of the outline nearest to the crossing. */
	ray: number
	/** The road from just outside the edge onward. */
	path: TownPath
	/** Place along the whole road of the first point of `path`. */
	along: number
}
