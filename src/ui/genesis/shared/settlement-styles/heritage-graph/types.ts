import type { TravelEdges } from "@/model/history/sim/travel-cost/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { StyleClimate } from "@/ui/genesis/shared/settlement-styles/types"

/** Generated heritages and how easily building customs pass between their homelands. */
export interface HeritageGraph extends TravelEdges {
	count: number
	/** Main climate of each homeland; null for a heritage without provinces. */
	climates: (StyleClimate | null)[]
	/** Share of each homeland that is high or broken ground, from 0 to 1. */
	highland: number[]
}

export type PeopledWorld = SerializedGenesisWorld &
	Required<Pick<SerializedGenesisWorld, "provinces" | "cultures" | "heritages">>

export interface Homelands {
	/** Provinces of each heritage's homeland, without its colonies overseas. */
	provinces: number[][]
	/** Heritage whose homeland holds each province, or -1. */
	owner: Int32Array
}

export interface HomelandsParams {
	world: PeopledWorld
	homelands: Homelands
}

export interface ProvinceVecParams {
	world: PeopledWorld
	province: number
}

export interface HeritagePair {
	a: number
	b: number
}

export interface HeritageLink extends HeritagePair {
	cost: number
}

export interface LinkCostParams extends HeritagePair {
	centres: readonly (Vec3 | null)[]
	climates: HeritageGraph["climates"]
	radiusKm: number
}

export interface GapParams extends HomelandsParams, HeritagePair {}
