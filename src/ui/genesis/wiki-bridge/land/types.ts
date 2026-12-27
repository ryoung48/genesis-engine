import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"

export interface LandStatsParams {
	world: SerializedGenesisWorld
	region: number
	areaKm2: number
	unitSystem: UnitSystem
}
