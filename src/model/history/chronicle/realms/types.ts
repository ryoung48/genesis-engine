import type {
	ChronicleGraph,
	ChronicleState,
} from "@/model/history/chronicle/types"

export type GovernmentFamilySlot =
	| "tribal"
	| "monarchy"
	| "republic"
	| "theocracy"
	| "colonial"

export interface CreateStateParams {
	graph: ChronicleGraph
	year: number
}

export interface StateParams {
	state: ChronicleState
}

export interface SetOwnerParams {
	state: ChronicleState
	graph: ChronicleGraph
	province: number
	realm: number
}

export interface SpawnParams {
	state: ChronicleState
	seat: number
	government: number
}

export interface RealmParams {
	state: ChronicleState
	realm: number
}

export interface CapacityParams extends MembersParams {
	capacity: Float64Array
}

export interface MembersParams {
	state: ChronicleState
	graph: ChronicleGraph
	realm: number
}

export interface PairParams {
	a: number
	b: number
}

export interface PairStateParams extends PairParams {
	state: ChronicleState
}

export interface SetAttitudeParams extends PairStateParams {
	value: number
}

export interface SetTieParams {
	state: ChronicleState
	subject: number
	overlord: number
	tie: number
}

export interface SetGovernmentParams extends RealmParams {
	government: number
}

export interface ResizeParams extends RealmParams {
	delta: number
}

export interface BumpParams extends PairStateParams {
	delta: number
}

export interface AlliesParams extends RealmParams {}

export interface FamilyParams {
	government: number
}

export interface AllianceParams extends PairStateParams {
	allied: boolean
}

export interface PairKeyParams {
	key: number
}

export interface BordersParams {
	state: ChronicleState
	graph: ChronicleGraph
	provinces: number[]
}
