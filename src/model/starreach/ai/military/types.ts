import type { Fleet } from "@/model/starreach/fleets/types"
import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type BuildParams = EmpireParams & {
	kind: ShipKind
}

export type GroupParams = EmpireParams & {
	fleets: Fleet[]
}

export type Want = {
	kind: ShipKind
	ratio: number
}
