import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type SettlementStyle =
	| "gabled"
	| "mediterranean"
	| "onion"
	| "domed"
	| "mudbrick"
	| "thatched"
	| "pagoda"
	| "indic"
	| "stilted"
	| "yurt"
	| "pyramid"
	| "lodge"
	| "norse"
	| "japanese"
	| "tibetan"
	| "polynesian"
	| "pueblo"
	| "rockcut"
	| "towerhouse"
	| "andean"
	| "arctic"

export type StyleClimate =
	| "rainforest"
	| "savanna"
	| "subtropical"
	| "mediterranean"
	| "temperate"
	| "boreal"
	| "steppe"
	| "desert"
	| "polar"

export interface SettlementStylesParams {
	world: SerializedGenesisWorld
	frame: WorldFrame | null
	/** Heritage id by culture key; only Earth's recorded cultures have one. */
	heritageByCulture: ReadonlyMap<string, string> | null
}
