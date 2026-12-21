import type { CrimeJobId } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type SlotsParams = {
	state: GameState
	colony: number
}

export type CrimeSlots = Record<CrimeJobId, number>
