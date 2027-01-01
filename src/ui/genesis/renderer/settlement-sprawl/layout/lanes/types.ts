import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** The even streets of a planned town. */
export interface Lattice {
	/** A place so many blocks along the two ways that the streets run. */
	at: (blocks: TownPoint) => TownPoint
	/** Blocks from the middle that take in the whole town. */
	blocks: number
}

export interface LatticeParams {
	plan: Plan
	turn: number
}
