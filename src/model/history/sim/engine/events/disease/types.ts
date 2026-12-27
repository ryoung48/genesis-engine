import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type { SharedRng } from "@/model/shared/random/rng"

export interface DiseaseState {
	rng: SharedRng
	startMs: Float64Array
	endMs: Float64Array
	immuneUntilMs: Float64Array
	tier: Uint8Array
	epidemic: Int32Array
	epidemicCount: number
	active: Set<number>
	tickQueued: boolean
	routeLinks: Map<number, number[]>
	routeLinksBatchTime: number
}

export interface CreateDiseaseStateParams {
	provinceCount: number
	seed: number
}

export interface DiseaseStateParams {
	state: HistoryState
}

export interface RunDiseaseTickParams {
	state: HistoryState
	previousTime: number
}

export interface InfectParams {
	state: HistoryState
	province: number
	disease: number
	tier: number
	epidemic: number
}

export interface ProvinceParams {
	state: HistoryState
	province: number
}

export interface ProvinceDiseaseParams extends ProvinceParams {
	disease: number
}

export interface IntroduceParams {
	state: HistoryState
	disease: number
}

export interface Contagion {
	province: number
	disease: number
	tier: number
	epidemic: number
}

export interface SpreadFromParams {
	state: HistoryState
	province: number
	disease: number
	contagions: Contagion[]
}

export interface ApplyMortalityParams {
	state: HistoryState
	province: number
	disease: number
	previousTime: number
}
