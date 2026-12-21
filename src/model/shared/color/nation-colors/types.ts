export type BuildNationColorsParams = {
	count: number
	seed: number
}

export type GenerateNationColorsParams = {
	count: number
	rng: { random(): number }
}
