import type {
	NationEconomy,
	NationFrame,
	WorldFrame,
} from "@/model/history/world-frame/types"
import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type ArmyWorld = Pick<
	SerializedGenesisWorld,
	| "climateZones"
	| "cultureTraditions"
	| "farming"
	| "locationGoods"
	| "locations"
	| "provinces"
	| "religionTenets"
	| "topography"
	| "vegetation"
	| "waterAccess"
>

export interface ArmyRealmParams {
	world: ArmyWorld
	frame: WorldFrame
	nation: NationFrame
	economy: NationEconomy
	provinces: readonly number[]
	// [JUSTIFICATION] Worlds without a farming clock have no ways of life.
	wayOfLife: WayOfLifeArrays | null
	year: number
}

export interface ArmyConditions {
	techLevel: number
	// Part of the people who live as tribes, 0 to 1.
	tribal: number
	// How well the realm is mounted; 1 is typical of settled farmland.
	mounted: number
	// 0 to 1: how strongly the realm shows each cause.
	signals: ReadonlyMap<string, number>
}

export interface LandShares {
	population: number
	open: number
	woods: number
	jungle: number
	desert: number
	hills: number
	mountains: number
	marsh: number
	snow: number
	coast: number
	urban: number
	farmers: number
	herders: number
	foragers: number
	horses: number
	camels: number
	tribal: number
}

export interface LandParams {
	realm: ArmyRealmParams
	provinces: readonly number[]
}

export interface TraitSharesParams {
	realm: ArmyRealmParams
	assignment: Int32Array
	traits: Uint8Array
	slots: number
}

export interface WealthParams {
	realm: ArmyRealmParams
	people: ReadonlyMap<number, number>
}

export interface GoodsParams {
	realm: ArmyRealmParams
}

export interface ProvinceParams {
	world: ArmyWorld
	province: number
}
