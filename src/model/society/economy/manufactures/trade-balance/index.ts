import type {
	TradeBalance,
	TradeBalanceParams,
} from "@/model/society/economy/manufactures/trade-balance/types"

function of({
	goodCount: G,
	marketCount: M,
	routes,
	price,
}: TradeBalanceParams): TradeBalance {
	const exported = new Float64Array(M)
	const imported = new Float64Array(M)
	for (let k = 0; k < routes.amount.length; k++) {
		const origin = routes.origin[k]
		const value = routes.amount[k] * price[origin * G + routes.good[k]]
		exported[origin] += value
		imported[routes.destination[k]] += value
	}
	const tradeBalance = new Float32Array(M)
	for (let m = 0; m < M; m++) {
		const total = exported[m] + imported[m]
		if (total > 0) tradeBalance[m] = (exported[m] - imported[m]) / total
	}
	return {
		exportValue: Float32Array.from(exported),
		importValue: Float32Array.from(imported),
		tradeBalance,
	}
}

export const TRADE_BALANCE = { of }
