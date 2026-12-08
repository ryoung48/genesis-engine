import type {
	ChronicleAnchor,
	ChronicleState,
} from "@/model/history/chronicle/types"

export interface SizeBin {
	low: number
	high: number
}

export interface BinOfParams {
	area: number
}

export interface SteeringTargets {
	shares: Float64Array
	count: number
	level: number
	scratch: Float64Array
}

export interface TargetsAtParams {
	anchors: ChronicleAnchor[]
	year: number
}

interface AreaChange {
	before: number
	after: number
}

export interface DeltaParams {
	state: ChronicleState
	targets: SteeringTargets
	changes: AreaChange[]
	realmDelta: number
}

export interface ObjectiveParams {
	hist: Float64Array
	total: number
	realms: number
	targets: SteeringTargets
}

export interface AcceptParams {
	delta: number
	random: () => number
}

export interface WeightParams {
	delta: number
}

export interface GovernmentDeltaParams {
	counts: number[]
	shares: number[]
	from: number
	to: number
}

export interface GovernmentObjectiveParams {
	counts: number[]
	shares: number[]
}

export interface YearLevelParams {
	anchors: ChronicleAnchor[]
	year: number
}
