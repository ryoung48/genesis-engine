import React from "react"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
import {
	ECONOMY_MAP_MODE_OPTIONS,
	type EconomyMapMode,
	isEconomyMapMode,
} from "@/ui/genesis/shared/map-modes"
import type { TradeFlowsView } from "@/ui/genesis/shared/trade-flows/types"
import { ManufacturesModeSection } from "./ManufacturesModeSection"
import { RawMaterialsModeSection } from "./RawMaterialsModeSection"
import type { EconomyModeSectionProps } from "./types"

const TRADE_FLOWS_VIEW_OPTIONS: { value: TradeFlowsView; label: string }[] = [
	{ value: "routes", label: "Routes" },
	{ value: "links", label: "Links" },
]

export const EconomyModeSection: React.FC<EconomyModeSectionProps> = ({
	colorMode,
	populationMode,
	setPopulationMode,
	setColorMode,
	hasMarkets,
	hasManufactures,
	isEarthImport,
	tradeGoodsView,
	manufacturesView,
	setTradeGoodsView,
	setManufacturesView,
	manufacturesOptions,
	tradeFlowsView,
	setTradeFlowsView,
	tradeFlowsMode,
	setTradeFlowsMode,
	tradeFlowsOptions,
}) => {
	if (!isEconomyMapMode({ colorMode, societyMode: populationMode })) return null
	const options = ECONOMY_MAP_MODE_OPTIONS.filter(([value]) =>
		value === "markets" ||
		value === "tradeFlows" ||
		value === "tradeBalance" ||
		value === "needsMet"
			? hasMarkets && (value === "markets" || hasManufactures)
			: value === "manufactures"
				? hasManufactures
				: !isEarthImport,
	).map(([value, label]) => ({ value, label }))
	const current: EconomyMapMode =
		colorMode === "rawMaterials" || colorMode === "manufactures"
			? colorMode
			: populationMode === "tradeFlows" ||
					populationMode === "tradeBalance" ||
					populationMode === "needsMet"
				? populationMode
				: "markets"
	return (
		<div className="space-y-1.5">
			<RadioGroup<EconomyMapMode>
				label="Economy mode"
				orientation="horizontal"
				options={options}
				value={current}
				onChange={(mode) => {
					if (mode === "rawMaterials" || mode === "manufactures") {
						setColorMode(mode)
						return
					}
					setColorMode("population")
					setPopulationMode(mode)
				}}
			/>
			{colorMode === "rawMaterials" && (
				<RawMaterialsModeSection
					tradeGoodsView={tradeGoodsView}
					setTradeGoodsView={setTradeGoodsView}
				/>
			)}
			{colorMode === "population" && populationMode === "tradeFlows" && (
				<>
					<RadioGroup<TradeFlowsView>
						label="Trade flows view"
						orientation="horizontal"
						options={TRADE_FLOWS_VIEW_OPTIONS}
						value={tradeFlowsMode}
						onChange={setTradeFlowsMode}
					/>
					<ManufacturesModeSection
						label="Good"
						manufacturesView={tradeFlowsView}
						setManufacturesView={setTradeFlowsView}
						options={tradeFlowsOptions}
					/>
				</>
			)}
			{colorMode === "manufactures" && (
				<ManufacturesModeSection
					label="Manufactures"
					manufacturesView={manufacturesView}
					setManufacturesView={setManufacturesView}
					options={manufacturesOptions}
				/>
			)}
		</div>
	)
}
