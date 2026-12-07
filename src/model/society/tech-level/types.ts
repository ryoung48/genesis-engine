export interface TechLevelParams {
	techLevel: number
}

export interface LeaderLevelParams {
	leaderLevel: number
}

export interface KardashevParams {
	watts: number
}

export interface SizePlan {
	percentages: number[]
	buckets: [number, number][]
}

export interface RealmLevelsParams {
	sovereign: Int32Array
	techLevel: Float32Array
}

export interface WorldPowerParams {
	population: Float32Array
	techLevel: Float32Array
}

export interface WorldPower {
	watts: number
	kardashev: number
}

export interface LogLinearParams {
	domain: number[]
	range: number[]
	x: number
}

export interface LeaderOrDefaultParams {
	target: number | undefined
}
