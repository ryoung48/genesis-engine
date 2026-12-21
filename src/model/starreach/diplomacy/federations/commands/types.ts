import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { GameState } from "@/model/starreach/state/types"

export type VoteRef = {
	state: GameState
	federation: Federation
	empire: number
	partner: number
}
