import React, { useMemo } from "react"
import { TRADE_GOODS_VIEW } from "@/ui/genesis/shared/trade-goods-view"
import type { TradeGoodsView } from "@/ui/genesis/shared/trade-goods-view/types"
import { SwatchDropdown } from "./SwatchDropdown"

export interface TradeGoodsModeSectionProps {
	tradeGoodsView: TradeGoodsView
	setTradeGoodsView: (v: TradeGoodsView) => void
}

export const TradeGoodsModeSection: React.FC<TradeGoodsModeSectionProps> = ({
	tradeGoodsView,
	setTradeGoodsView,
}) => {
	const options = useMemo(() => TRADE_GOODS_VIEW.options(), [])
	return (
		<SwatchDropdown
			label="Trade goods"
			options={options}
			value={tradeGoodsView}
			onChange={setTradeGoodsView}
		/>
	)
}
