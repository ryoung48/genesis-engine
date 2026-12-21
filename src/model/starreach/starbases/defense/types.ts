import type { Layers } from "@/model/starreach/designs/layers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Starbase } from "@/model/starreach/starbases/types"
import type { Outpost } from "@/model/starreach/territory/outposts/types"

export type BaseStateParams = {
	state: GameState
	starbase: Starbase
}

export type OutpostParams = {
	state: GameState
	outpost: Outpost
}

export type GrowParams = {
	outpost: Outpost
	before: Layers
	after: Layers
}

export type RepairParams = {
	state: GameState
}
