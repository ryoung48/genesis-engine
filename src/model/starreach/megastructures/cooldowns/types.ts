import type { CooldownKind } from "@/model/starreach/megastructures/types"
import type { GameState } from "@/model/starreach/state/types"

export type ReadyParams = {
	state: GameState
	kind: CooldownKind
	id: number
}

export type StartParams = ReadyParams & {
	days: number
}
