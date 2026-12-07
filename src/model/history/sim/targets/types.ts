export interface TargetProfileParams {
	leaderLevel: number
	habitableProvinces: number
}

export interface TargetProfile {
	stateHeld: number
	sizeShares: number[]
	ceiling: number
}

export interface ContactShareParams {
	years: number
}

export interface SizeBucketParams {
	size: number
}
