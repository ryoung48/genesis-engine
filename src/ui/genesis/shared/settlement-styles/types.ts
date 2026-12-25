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

export interface SettlementLook {
	style: SettlementStyle
	walled: boolean
}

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

export interface SettlementLooksParams {
	world: SerializedGenesisWorld
	frame: WorldFrame | null
	/** Heritage id by culture key; only Earth's recorded cultures have one. */
	heritageByCulture: ReadonlyMap<string, string> | null
	/** Townspeople by province. */
	population: Float32Array
	capitals: ReadonlySet<number>
}

export type ProvinceStylesParams = Pick<
	SettlementLooksParams,
	"world" | "frame" | "heritageByCulture"
>

export interface EarthStyleParams {
	culture: string
	heritageByCulture: ReadonlyMap<string, string>
}
