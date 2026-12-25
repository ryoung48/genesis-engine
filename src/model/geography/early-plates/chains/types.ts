import type { Walker } from "@/model/geography/lid/walks/types"

export interface Leg {
	km: number
	turn: number
}

export interface Wave {
	km: number
	deg: number
}

export interface TraceLegsParams {
	rng: () => number
	start: Walker
	legs: Leg[]
	waves: readonly Wave[]
}
