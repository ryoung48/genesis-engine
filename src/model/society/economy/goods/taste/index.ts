import type {
	TasteGood,
	TasteRate,
	TasteWeightsParams,
} from "@/model/society/economy/goods/taste/types"

// Monthly end-use units per 1,000 residents, rural then urban, copied from the
// "Raw goods" and "Produced goods" demand tables of plans/deferred/market-demand-model.md,
// this project's EU5-derived end-use rates (built from the EU5 Wiki Goods page,
// version 1.3). plans/ is gitignored, so the values live here. Spices sum the
// cloves, pepper, saffron and chili rows. Gems, ivory, pearls and silk have no
// end-use rate (jewelry, weaponry and fine cloth consume them), so their taste
// weight is 0.
const RATES: Readonly<Record<string, TasteRate>> = {
	cocoa: [0.0001, 0.0008],
	coffee: [0.0002, 0.0012],
	fur: [0.0007, 0.002],
	incense: [0, 0.0015],
	marble: [0, 0.0007],
	medicaments: [0.0006, 0.002],
	spices: [
		0.00005 + 0.0001 + 0.00001 + 0.0002,
		0.0003 + 0.0005 + 0.00015 + 0.0006,
	],
	sugar: [0.0005, 0.002],
	tea: [0.0002, 0.001],
	tobacco: [0.0002, 0.001],
	wine: [0.001, 0.006],
	fine_cloth: [0.0001, 0.002],
	furniture: [0.001, 0.004],
	lacquerware: [0.00005, 0.0005],
	glass: [0.0005, 0.0062],
	porcelain: [0, 0.0005],
	books: [0.0001, 0.003],
	liquor: [0.0003, 0.003],
	jewelry: [0.00005, 0.0005],
	gems: [0, 0],
	ivory: [0, 0],
	pearls: [0, 0],
	silk: [0, 0],
}

function weight({ good, urban }: { good: TasteGood; urban: boolean }): number {
	const rate = RATES[good.key]
	if (!rate) return 0
	return rate[urban ? 1 : 0] * good.luxuryCoverage
}

function weights({ goods, urban }: TasteWeightsParams): Float64Array {
	return Float64Array.from(goods, (good) => weight({ good, urban }))
}

export const TASTE = { weights, rates: RATES }
