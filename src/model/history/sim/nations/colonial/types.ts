export interface ColonialGeography {
	seeds: ArrayLike<number>
	size: Int32Array
	waterAccess: Uint8Array
	techLevel: Float32Array
	provinceSeeds: Int32Array
	r_xyz: Float32Array
	maxSpreadRad: number
}

export interface AssignColonialRelationsParams extends ColonialGeography {
	nationColonizer: Int32Array
	// Per independent nation that was once a colony, its colonizer, else -1.
	formerColonizer: Int32Array
	// Per province, settled for every realm before colonies are chosen.
	governmentType: Uint8Array
	// Per nation, the coastal colony an inland colony grew from, else -1.
	colonyRoot: Int32Array
	assignment: Int32Array
	regionProvince: Int32Array
	regionAdjOffset: Int32Array
	regionAdjList: Int32Array
	colonialFraction: number
	olderColonyShare: number
	formerFraction: number
	olderFormerShare: number
	newestLandShare: number
	contactYear: Int32Array
	arrivalYear: Int32Array
}

export interface NewestLandShareParams {
	leaderLevel: number
}

export interface ColonialTarget {
	nation: number
	capital: number
	coastal: boolean
	pool: number
}

export interface SplitByAgeParams
	extends Pick<
		AssignColonialRelationsParams,
		"seeds" | "size" | "newestLandShare" | "contactYear" | "arrivalYear"
	> {}

export interface ColonizeParams {
	queue: ColonialTarget[]
	budgets: number[]
	colonizers: number[]
	geography: AssignColonialRelationsParams
	landBorders: Set<number>
	former: boolean
}

export interface ShuffledTargetsParams {
	seeds: ArrayLike<number>
	// Per nation, whether it owns ocean coast.
	coastal: boolean[]
	excluded: Set<number>
}

export interface AssignEraParams {
	params: AssignColonialRelationsParams
	colonizers: number[]
	excluded: Set<number>
	newest: number[]
	coastal: boolean[]
	landBorders: Set<number>
	nationColonizer: Int32Array
	fraction: number
	olderShare: number
	former: boolean
}

export interface ClosestColonizerParams {
	target: number
	colonizers: number[]
	geography: ColonialGeography & { nationColonizer: Int32Array }
	landBorders: Set<number>
	blockedColonizers: Set<number>
	anyTech: boolean
}

export type LandBordersParams = Pick<
	AssignColonialRelationsParams,
	| "seeds"
	| "assignment"
	| "regionProvince"
	| "regionAdjOffset"
	| "regionAdjList"
>

export interface InlandParentParams {
	target: number
	neighbors: Map<number, number[]>
	geography: AssignColonialRelationsParams
	landBorders: Set<number>
	anyTech: boolean
}
