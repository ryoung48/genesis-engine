import type { GameState } from "@/model/starreach/state/types"

export type FleetParams = {
	state: GameState
	from: number
	empire: number
	system: number
}
