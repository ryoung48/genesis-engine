import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"

export type HullLimitParams = {
	state: GameState
	empire: number
	kind: ShipKind
}

export type OpenParams = HullLimitParams & {
	queued: number
}
