import type {
	House,
	Spot,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface RaiseParams {
	houses: readonly House[]
	/** Middle of the built ground. */
	heart: Spot
	population: number
}
