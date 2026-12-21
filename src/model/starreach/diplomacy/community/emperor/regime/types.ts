import type { GovernmentBackup } from "@/model/starreach/diplomacy/community/types"
import type { GameState } from "@/model/starreach/state/types"

export type RegimeRef = {
	state: GameState
	empire: number
}

export type RestoreRef = {
	state: GameState
	empire: number
	backup: GovernmentBackup
}
