import type { HistoryState } from "@/model/history/sim/engine/state/types"

export interface InitTechLevelParams {
	state: HistoryState
}

export interface AdvanceTechLevelParams {
	state: HistoryState
	yearFraction: number
}

export interface TechEffectParams {
	techLevel: number
}

export interface MarchDaysParams {
	distanceKm: number
	techLevel: number
}

export interface SiegeEdgeParams {
	besieger: number
	site: number
}

export interface LogisticsScaleParams {
	knee: number
	troops: number
}

export interface PopulationMeanParams {
	state: HistoryState
	provinces: Iterable<number>
	values: Float32Array
}

export interface RealmTechLevelParams {
	state: HistoryState
	provinces: Iterable<number>
}

export interface MaxCitySizeParams {
	techLevel: number
	realmPopulation: number
}

export interface TechLevelSpinUp {
	origin: number
	years: number
}

export interface SovereignsParams {
	state: HistoryState
}
