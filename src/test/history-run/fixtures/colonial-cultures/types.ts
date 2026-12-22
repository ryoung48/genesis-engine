export interface ColonySpec {
	provinces: number
	// Relative to the colonizer's provinces, which hold the median population.
	density: number
	isolation: number
	age: number
	zone: number
	spacingKm: number
	// Index of the coastal colony this one lies inland of, else -1.
	root: number
}

export interface ColonialWorldParams {
	colonies: ColonySpec[]
}
