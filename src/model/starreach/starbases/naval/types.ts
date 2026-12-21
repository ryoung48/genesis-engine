import type { ExplainLine } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Starbase } from "@/model/starreach/starbases/types"

export type AnchorageParams = {
	starbase: Starbase
}

export type CapLinesParams = {
	state: GameState
	empire: number
	modifierLines: ExplainLine[]
}
