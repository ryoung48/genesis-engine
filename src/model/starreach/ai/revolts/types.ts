import type { Revolt } from "@/model/starreach/revolts/types"
import type { GameState } from "@/model/starreach/state/types"
import type { RevoltApproachRow } from "@/model/starreach/tables/types"

export type RevoltRef = {
	state: GameState
	revolt: Revolt
}

export type WeightRef = RevoltRef & {
	row: RevoltApproachRow
}
