import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"

import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** A flat height as the view shows it: its edge, and the slope that drops from the near half of that edge. */
export interface Terrace {
	middle: TownPoint
	across: number
	up: number
	/** Height over the ground below it, in house widths. */
	rise: number
	/** Closed, and anticlockwise from the left end of its nearest side. */
	rim: TownPath
}

export interface Hill {
	/** From the lowest up. */
	terraces: Terrace[]
	/** Open ground at the foot, for the market. */
	foot: TownPoint
}

export interface TerraceParams {
	middle: TownPoint
	across: number
	up: number
	rise: number
	sides: number
	roll: () => number
}

export interface ShapeParams {
	plan: Plan
	middle: TownPoint
	/** Whether a lower step lies around the citadel. */
	stepped: boolean
}

export interface AroundParams {
	hill: Hill
	from: TownPoint
}

export interface CitadelParams {
	plan: Plan
	middle: TownPoint
	across: number
}

export interface SlopeParams {
	plan: Plan
	/** From left to right. */
	edge: TownPath
	middle: TownPoint
	across: number
	rise: number
}
