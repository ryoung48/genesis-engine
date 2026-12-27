import type {
	Point,
	Solid,
} from "@/ui/genesis/renderer/settlement-icons/solids/types"
import type { SettlementIconKey } from "@/ui/genesis/renderer/settlement-icons/types"

/** `full` is the whole town, for close up; `simple` a few large buildings. */
export type TownDetail = "full" | "simple"

export interface BuildingParams {
	at: Point
	scale: number
	detail: TownDetail
}

export interface HomeParams extends BuildingParams {
	/** Counts the homes of a town, so that they differ. */
	index: number
}

export type Builder = (params: BuildingParams) => Solid[]

export interface TownBuilders {
	home: (params: HomeParams) => Solid[]
	/** The one building that sets a town apart. */
	landmark: Builder
	/** Where the ruler of a capital sits, with its flag. */
	seat: Builder
	tower: Builder
	gate: Builder
	/** Corners of the wall as shares of its half size, starting left of the gate and going round by the back. */
	corners: readonly Point[]
	rounded: boolean
	toothed: boolean
}

export interface TownParams {
	key: SettlementIconKey
	detail: TownDetail
}

export interface TownPlan {
	/** Half the width of the drawing. */
	reach: number
	ground: Point
	groundSize: Point
	solids: readonly Solid[]
}

export interface Enclosure {
	middle: Point
	size: Point
	high: number
	towerScale: number
}

export interface EncloseParams {
	builders: TownBuilders
	enclosure: Enclosure
	detail: TownDetail
}

export interface Lots {
	seat: Point
	seatScale: number
	homes: readonly Point[]
	homeScale: number
}
