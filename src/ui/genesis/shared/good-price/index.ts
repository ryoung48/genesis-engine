import { GOODS } from "@/model/society/economy/goods"
import type { GoodPriceParams } from "@/ui/genesis/shared/good-price/types"

function multiplier({ good, price }: GoodPriceParams): string {
	const base = GOODS.all[good].value
	return `×${(price / base).toLocaleString("en-US", { maximumSignificantDigits: 2 })}`
}

function format(params: GoodPriceParams): string {
	if (!(params.price > 0)) return "—"
	const { unit } = GOODS.all[params.good]
	return `${GOODS.formatAmount(params.price)} ducats / ${unit} ${multiplier(params)}`
}

function ducats(amount: number): string {
	return `${GOODS.formatAmount(amount)} ducats`
}

export const GOOD_PRICE = { format, ducats }
