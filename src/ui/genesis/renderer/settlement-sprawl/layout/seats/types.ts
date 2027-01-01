import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface BuiltUpParams {
	plan: Plan
	yards: readonly Yard[]
}

export interface SeatParams extends BuiltUpParams {
	/** How far out to look first, from 0 at the market to 1 at the edge. */
	out: number
}

export interface GroundsParams {
	foot: TownPoint
	size: number
	/** Depth of the open ground in front. */
	court: number
}

export interface Seat {
	at: TownPoint
	/** Distance to the nearest street, yard or edge. */
	room: number
}
