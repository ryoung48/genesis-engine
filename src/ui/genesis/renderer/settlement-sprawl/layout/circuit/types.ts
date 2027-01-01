import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Site } from "@/ui/genesis/renderer/settlement-sprawl/layout/site/types"

/** Neighbouring rays of an outline that all end on land, or all on water. */
export interface Run {
	wet: boolean
	/** Whether the run goes all the way round. */
	closed: boolean
	rays: number[]
}

export interface Outline {
	site: Site
	/** Distance from the centre to the edge of the town along each ray. */
	reaches: number[]
	runs: Run[]
}

export interface TraceParams {
	site: Site
	radius: number
	pulls: readonly number[]
	/** Rays that a square wall is turned by, or null for a town that grew. */
	turn: number | null
	roll: () => number
}

export interface EdgeParams {
	outline: Outline
	ray: number
}

export interface InsideParams {
	outline: Outline
	point: TownPoint
}

export interface RunParams {
	outline: Outline
	run: Run
}

export interface CornersParams extends RunParams {
	/** Places that want a gate. */
	wanted: readonly TownPoint[]
	/** Places where the wall turns a square corner. */
	pins: readonly TownPoint[]
	roll: () => number
}

/** A straight side of wall between two towers. */
export interface Side {
	from: TownPoint
	to: TownPoint
	gate: boolean
}

export interface SettleParams {
	outline: Outline
	sides: readonly Side[]
}

export interface UnwindParams {
	run: Run
	/** Rays that the gates stand on. */
	rays: readonly number[]
}

export interface AlongParams {
	path: TownPath
	point: TownPoint
}

export interface GatewaysParams {
	path: TownPath
	wanted: readonly TownPoint[]
	closed: boolean
}

/** Part of a path, by distance along it. */
export interface StretchParams {
	from: number
	to: number
}

export interface PullParams {
	angle: number
	/** Ways that the town's roads lead, as angles. */
	pulls: readonly number[]
}

export interface SmoothRunsParams {
	wet: boolean[]
	reaches: number[]
}
