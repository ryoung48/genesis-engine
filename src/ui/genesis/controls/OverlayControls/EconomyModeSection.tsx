import React from "react"
import { TradeGoodsModeSection } from "./TradeGoodsModeSection"
import type { EconomyModeSectionProps } from "./types"

export const EconomyModeSection: React.FC<EconomyModeSectionProps> = ({
	colorMode,
	tradeGoodsView,
	setTradeGoodsView,
}) =>
	colorMode === "tradeGoods" ? (
		<TradeGoodsModeSection
			tradeGoodsView={tradeGoodsView}
			setTradeGoodsView={setTradeGoodsView}
		/>
	) : null
