import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface SpreadParams {
	plan: Plan
	centre: TownPoint
	/** Half the width and height of the square. */
	across: number
	up: number
}
