export interface WaitParams {
	rng: () => number
	rate: number
}

export interface DrawClassParams {
	classes: readonly number[]
	rates: Record<number, number>
	total: number
	u: number
}
