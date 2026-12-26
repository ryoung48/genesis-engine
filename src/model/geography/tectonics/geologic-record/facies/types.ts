export interface FaciesMix {
	km: number
	carb: number
	salt: number
	coal: number
	organic: number
}

export interface LayParams extends FaciesMix {
	mix: FaciesMix
}
