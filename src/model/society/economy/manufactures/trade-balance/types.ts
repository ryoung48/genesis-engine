import type { RouteRecords } from "@/model/society/economy/routing/types"

export interface TradeBalanceParams {
	goodCount: number
	marketCount: number
	routes: RouteRecords
	price: Float64Array
}

export interface TradeBalance {
	exportValue: Float32Array
	importValue: Float32Array
	tradeBalance: Float32Array
}
