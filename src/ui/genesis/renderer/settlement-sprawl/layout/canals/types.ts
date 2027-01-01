import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface DigParams {
	plan: Plan
	path: TownPath
}

export interface ReachOutParams {
	plan: Plan
	from: TownPoint
	heading: TownPoint
}

export interface ArcParams {
	plan: Plan
	/** Rays of the land side, from one end of the waterfront round to the other. */
	land: readonly number[]
	/** How far out it runs, from 0 at the middle to 1 at the edge. */
	share: number
}

export interface MouthParams {
	plan: Plan
	/** The ray at one end of the land side. */
	ray: number
	/** Way round from there over the waterfront. */
	turn: 1 | -1
	length: number
}
