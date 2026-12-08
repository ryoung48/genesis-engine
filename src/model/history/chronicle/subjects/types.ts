import type { Chronicle, StepContext } from "@/model/history/chronicle/types"

export interface ReleaseParams {
	ctx: StepContext
	realm: number
}

export interface SettleParams {
	ctx: StepContext
	realm: number
	colonizer: number
}

export interface IndependenceParams {
	ctx: StepContext
}

export interface ColonyBudgetParams {
	chronicle: Chronicle
	level: number
}

export interface CapacityOfParams {
	ctx: StepContext
	realm: number
}

export interface OutranksParams {
	ctx: StepContext
	colonizer: number
	realm: number
	ratio: number
}
