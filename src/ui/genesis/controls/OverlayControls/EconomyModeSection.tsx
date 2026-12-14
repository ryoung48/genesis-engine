import React from "react"
import { isEconomyMapMode } from "@/ui/genesis/shared/map-modes"
import { ManufacturesModeSection } from "./ManufacturesModeSection"
import { RawMaterialsModeSection } from "./RawMaterialsModeSection"
import type { EconomyModeSectionProps } from "./types"

export const EconomyModeSection: React.FC<EconomyModeSectionProps> = ({
	colorMode,
	populationMode,
	tradeGoodsView,
	manufacturesView,
	setTradeGoodsView,
	setManufacturesView,
	manufacturesOptions,
	tradeFlowsView,
	setTradeFlowsView,
	tradeFlowsOptions,
}) => {
	if (!isEconomyMapMode({ colorMode, societyMode: populationMode })) return null
	return (
		<div className="space-y-1.5">
			{colorMode === "rawMaterials" && (
				<RawMaterialsModeSection
					tradeGoodsView={tradeGoodsView}
					setTradeGoodsView={setTradeGoodsView}
				/>
			)}
			{colorMode === "population" && populationMode === "tradeFlows" && (
				<ManufacturesModeSection
					label="Good"
					manufacturesView={tradeFlowsView}
					setManufacturesView={setTradeFlowsView}
					options={tradeFlowsOptions}
				/>
			)}
			{colorMode === "manufactures" && (
				<ManufacturesModeSection
					label="Crafts"
					manufacturesView={manufacturesView}
					setManufacturesView={setManufacturesView}
					options={manufacturesOptions}
				/>
			)}
		</div>
	)
}
