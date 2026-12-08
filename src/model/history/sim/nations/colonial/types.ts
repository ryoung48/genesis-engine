interface ColonialGeography {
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
	newestLandShare: number
	contactYear: Int32Array
	arrivalYear: Int32Array
}

export interface NewestLandShareParams {
	leaderLevel: number
}

interface ColonialTarget {
	nation: number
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
}

export interface ClosestColonizerParams {
	target: number
	colonizers: number[]
	geography: Pick<
		ColonialGeography,
		"seeds" | "techLevel" | "provinceSeeds" | "r_xyz" | "maxSpreadRad"
	>
	landBorders: Set<number>
	blockedColonizers: Set<number>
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
}
