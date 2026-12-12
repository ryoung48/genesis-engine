import React from "react"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
import {
	ECONOMY_MAP_MODE_OPTIONS,
	type EconomyMapMode,
	isEconomyMapMode,
} from "@/ui/genesis/shared/map-modes"
import { RawMaterialsModeSection } from "./RawMaterialsModeSection"
import type { EconomyModeSectionProps } from "./types"

export const EconomyModeSection: React.FC<EconomyModeSectionProps> = ({
	colorMode,
	populationMode,
	setPopulationMode,
	setColorMode,
	hasMarkets,
	isEarthImport,
	tradeGoodsView,
	setTradeGoodsView,
}) => {
	if (!isEconomyMapMode({ colorMode, societyMode: populationMode })) return null
	const options = ECONOMY_MAP_MODE_OPTIONS.filter(([value]) =>
		value === "markets" ? hasMarkets : !isEarthImport,
	).map(([value, label]) => ({ value, label }))
	return (
		<div className="space-y-1.5">
			<RadioGroup<EconomyMapMode>
				label="Economy mode"
				orientation="horizontal"
				options={options}
				value={colorMode === "rawMaterials" ? "rawMaterials" : "markets"}
				onChange={(mode) => {
					if (mode === "rawMaterials") {
						setColorMode("rawMaterials")
						return
					}
					setColorMode("population")
					setPopulationMode("markets")
				}}
			/>
			{colorMode === "rawMaterials" && (
				<RawMaterialsModeSection
					tradeGoodsView={tradeGoodsView}
					setTradeGoodsView={setTradeGoodsView}
				/>
			)}
		</div>
	)
}
