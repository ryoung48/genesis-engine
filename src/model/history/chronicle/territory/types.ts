import type { StepContext } from "@/model/history/chronicle/types"

export interface TerritoryParams {
	ctx: StepContext
}

export interface FoundParams {
	ctx: StepContext
	seat: number
	provinces: number[]
	colonizer: number
}

export interface PartitionParams {
	ctx: StepContext
	realm: number
	members: number[]
	colonizer: number
}

export interface SecedeParams extends PartitionParams {}

export interface OpenLandParams {
	ctx: StepContext
}

export interface ReattachParams {
	ctx: StepContext
	realm: number
	taker: number
	original: number[]
}

export interface FoundRealmParams extends FoundParams {
	realm: number
}
