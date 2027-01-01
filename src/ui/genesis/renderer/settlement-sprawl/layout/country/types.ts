import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface PlaceParams {
	plan: Plan
	foot: TownPoint
	kind: HouseKind
	size: number
	/** Clear ground to leave beside roads. */
	verge: number
}

export interface EstateParams {
	plan: Plan
	middle: TownPoint
}
