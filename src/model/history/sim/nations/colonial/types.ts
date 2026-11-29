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
	assignment: Int32Array
	regionProvince: Int32Array
	regionAdjOffset: Int32Array
	regionAdjList: Int32Array
	colonialFraction: number
}

export interface ClosestColonizerParams {
	target: number
	colonizers: number[]
	geography: ColonialGeography
	landBorders: Set<number>
}

export type LandBordersParams = Pick<
	AssignColonialRelationsParams,
	| "seeds"
	| "assignment"
	| "regionProvince"
	| "regionAdjOffset"
	| "regionAdjList"
>
