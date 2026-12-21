import type { SharedRng } from "@/model/shared/random/rng"
import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"

export type ExiledLeader = {
	leader: Leader
	since: number
}

export type LeaderRef = {
	state: GameState
	empire: number
}

export type ExileParams = LeaderRef & {
	name: string
	rng: SharedRng
}

export type ReturnParams = LeaderRef & {
	name: string
	traits: string[]
}

export type TraitParams = LeaderRef & {
	anyOf: string[]
	trait: string
}
