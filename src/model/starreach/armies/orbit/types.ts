import type { GameState } from "@/model/starreach/state/types"

export type OrbitParams = {
	state: GameState
	system: number
}

export type EmpireOrbitParams = OrbitParams & {
	empire: number
}
