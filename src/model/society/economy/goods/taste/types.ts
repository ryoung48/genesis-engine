export type TasteRate = readonly [rural: number, urban: number]

export interface TasteWeightsParams {
	goods: readonly TasteGood[]
	urban: boolean
}

export interface TasteGood {
	key: string
	luxuryCoverage: number
}
