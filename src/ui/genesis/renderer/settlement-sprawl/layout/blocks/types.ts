import type { Lattice } from "@/ui/genesis/renderer/settlement-sprawl/layout/lanes/types"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** A rounded square kept free of ordinary houses. */
export interface Yard {
	centre: TownPoint
	across: number
	up: number
}

export interface FillParams {
	plan: Plan
	yards: readonly Yard[]
}

export interface FillBlocksParams extends FillParams {
	lattice: Lattice
}

export interface TakenParams {
	foot: TownPoint
	yards: readonly Yard[]
}

export interface FitsParams {
	foot: TownPoint
	plan: Plan
	/** Clear ground to leave on each side of the paths. */
	verge: number
}

export interface RoomParams extends FitsParams {
	width: number
	height: number
}

export interface RibbonParams {
	plan: Plan
	path: TownPath
}
