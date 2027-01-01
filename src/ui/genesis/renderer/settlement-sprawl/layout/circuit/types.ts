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

export interface CornersParams {
	outline: Outline
	run: Run
	roll: () => number
}

export interface GatesParams {
	corners: TownPath
	closed: boolean
	radius: number
}

export interface SmoothRunsParams {
	wet: boolean[]
	reaches: number[]
}
