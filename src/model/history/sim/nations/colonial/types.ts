export interface ColonialGeography {
	seeds: ArrayLike<number>
	size: Int32Array
	waterAccess: Uint8Array
	provinceSeeds: Int32Array
	r_xyz: Float32Array
	maxSpreadRad: number
}

export interface AssignColonialRelationsParams extends ColonialGeography {
	nationColonizer: Int32Array
	assignment: Int32Array
	colonialFraction: number
}

export interface FixColonialRelationsParams extends ColonialGeography {
	nationColonizer: Int32Array
	techLevel: Float32Array
}

export interface ColonizerCandidatesParams {
	seeds: ArrayLike<number>
	size: Int32Array
	waterAccess: Uint8Array
	nationColonizer: Int32Array
}

export interface ClosestColonizerParams {
	capital: number
	colonizers: number[]
	geography: ColonialGeography
	techLevel: Float32Array | null
}
