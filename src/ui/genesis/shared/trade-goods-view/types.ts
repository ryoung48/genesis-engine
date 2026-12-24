export type TradeGoodsView = "all" | `good:${string}`

export interface TradeGoodsViewOption {
	value: TradeGoodsView
	label: string
	rgb: [number, number, number] | null
}
