import type { ArmyRealmParams } from "@/model/history/army/conditions/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface FleetRealmParams extends ArmyRealmParams {
	world: ArmyRealmParams["world"] &
		Pick<SerializedGenesisWorld, "mesh" | "riverAccess">
}

export interface CoastShares {
	// Ports that face another shore across the water.
	narrow: number
	river: number
	cold: number
	warm: number
	// No land border with another realm.
	island: boolean
	// The largest fleet of a realm across a border or a strait.
	rivalShips: number
}
