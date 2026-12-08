import type { StepContext } from "@/model/history/chronicle/types"

export interface ConflictParams {
	ctx: StepContext
}

export interface WarParams {
	ctx: StepContext
	a: number
	b: number
}

export interface SideStrengthParams {
	ctx: StepContext
	realm: number
	opponent: number
}

export interface SubjugateParams {
	ctx: StepContext
	win: number
	lose: number
}

export interface TransferParams extends SubjugateParams {
	members: number[]
}

export interface FrontParams {
	ctx: StepContext
	win: number
	lose: number
	members: number[]
}
