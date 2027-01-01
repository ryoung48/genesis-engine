import type { Entry } from "@/ui/genesis/renderer/settlement-sprawl/layout/entries/types"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface RaiseParams {
	plan: Plan
	/** How far the peak lies to the right, or to the left when it is less than nothing, from -1 to 1. */
	lean: number
}

/** The rock face behind a town. */
export interface Rock {
	/** Foot of the rock along each ray at its back, from right to left. */
	foot: TownPoint[]
	/** Edge of the town's ground along the same rays. */
	top: TownPoint[]
}

export interface RockParams extends RaiseParams {
	rock: Rock
}

export interface TerracesParams {
	plan: Plan
	rock: Rock
	/** Spot that the stairs lead up to. */
	goal: TownPoint
	/** Ground that the terraces run round. */
	isTaken: (point: TownPoint) => boolean
}

/** One level of a mountainside: the edges that its houses stand behind. */
export interface Level {
	up: number
	edges: TownPath[]
}

export interface ClimbParams {
	plan: Plan
	path: TownPath
}

export interface DivertParams {
	plan: Plan
	entry: Entry
}
