import React from "react"
import { TradeGoodsModeSection } from "./TradeGoodsModeSection"
import type { EconomyModeSectionProps } from "./types"

export const EconomyModeSection: React.FC<EconomyModeSectionProps> = ({
	colorMode,
	populationMode,
	tradeGoodsView,
	setTradeGoodsView,
	tradeFlowsView,
	setTradeFlowsView,
}) => {
	if (colorMode === "tradeGoods")
		return (
			<TradeGoodsModeSection
				label="Trade goods"
				tradeGoodsView={tradeGoodsView}
				setTradeGoodsView={setTradeGoodsView}
			/>
		)
	if (colorMode === "population" && populationMode === "tradeFlows")
		return (
			<TradeGoodsModeSection
				label="Good"
				tradeGoodsView={tradeFlowsView}
				setTradeGoodsView={setTradeFlowsView}
			/>
		)
	return null
}
