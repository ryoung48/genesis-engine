import type { StepContext } from "@/model/history/chronicle/types"

export interface ReleaseParams {
	ctx: StepContext
	realm: number
}

export interface SettleParams {
	ctx: StepContext
	realm: number
}

export interface IndependenceParams {
	ctx: StepContext
}
