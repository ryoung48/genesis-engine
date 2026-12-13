export interface EconomyTuning {
	workforceShare: number
	madeWorkforceShare: number
	ruralValuePerPoint: number
	ducatsPerFmgValue: number
	materialsShare: number
	urbanRawValuePerWorker: number
	urbanValuePerWorker: number
	minPriceShare: number
	maxPriceShare: number
	priceExponent: number
	variety: number
	distanceElasticity: number
	allocationRounds: number
	reachMultiple: number
	needShares: readonly number[]
	needReferenceTechLevel: number
	needElasticity: readonly number[]
	peoplePerPoint: number
}
