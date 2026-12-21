import type { GameState } from "@/model/starreach/state/types"

export type GlobalFlagRef = {
	state: GameState
	flag: string
}

export type RaiseGlobalRef = GlobalFlagRef & {
	empire: number
}
