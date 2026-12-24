import React from "react"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import { isEconomyMapMode } from "@/ui/genesis/shared/map-modes"
import { TradeGoodsModeSection } from "./TradeGoodsModeSection"
import type { EconomyModeSectionProps } from "./types"

export const EconomyModeSection: React.FC<EconomyModeSectionProps> = ({
	colorMode,
	populationMode,
	tradeGoodsView,
	setTradeGoodsView,
	tradeFlowsView,
	setTradeFlowsView,
	hasMarkets,
	showTradeFlows,
	setShowTradeFlows,
}) => {
	if (!isEconomyMapMode({ colorMode, societyMode: populationMode })) return null
	return (
		<div className="space-y-1.5">
			{colorMode === "tradeGoods" && (
				<TradeGoodsModeSection
					label="Trade goods"
					tradeGoodsView={tradeGoodsView}
					setTradeGoodsView={setTradeGoodsView}
				/>
			)}
			{hasMarkets && (
				<ToggleRow
					label="Trade flows"
					checked={showTradeFlows}
					onChange={setShowTradeFlows}
				/>
			)}
			{hasMarkets && showTradeFlows && (
				<TradeGoodsModeSection
					label="Good traded"
					tradeGoodsView={tradeFlowsView}
					setTradeGoodsView={setTradeFlowsView}
				/>
			)}
		</div>
	)
}
