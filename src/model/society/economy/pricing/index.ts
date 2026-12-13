import { ECONOMY_TUNING } from "@/model/society/economy/economy-tuning"
import type { PriceParams } from "@/model/society/economy/pricing/types"

function price({ value, demand, supply }: PriceParams): number {
	const { priceExponent, minPriceShare, maxPriceShare } = ECONOMY_TUNING
	if (demand <= 0 && supply <= 0) return value
	const ratio = supply <= 0 ? Number.POSITIVE_INFINITY : demand / supply
	return (
		value *
		Math.min(maxPriceShare, Math.max(minPriceShare, ratio ** priceExponent))
	)
}

export const PRICING = { price }
