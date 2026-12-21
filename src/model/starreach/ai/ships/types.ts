import type { CivilianKind } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireShipsParams = {
	state: GameState
	empire: number
}

export type KindShipsParams = EmpireShipsParams & {
	kind: CivilianKind
}
