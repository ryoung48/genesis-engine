import React from "react"
import { CollapsibleSectionHeader } from "@/ui/components/composites/CollapsibleSectionHeader"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
import {
	CLIMATE_LAYER_MODES,
	type ColorMode,
	isClimateLayerMode,
} from "@/ui/genesis/shared/colors"
import type { ClimateSubMode } from "./types"

export interface ClimateModeSectionProps {
	colorMode: ColorMode
	setColorMode: (v: ColorMode) => void
	climateExpanded: boolean
	setClimateExpanded: (v: boolean | ((prev: boolean) => boolean)) => void
	climateSubMode: ClimateSubMode
	setClimateSubMode: (v: ClimateSubMode) => void
}

const CLIMATE_LAYER_LABELS: Record<
	(typeof CLIMATE_LAYER_MODES)[number],
	string
> = {
	gdd: "GDD",
	gint: "GInt",
	pet: "PET",
	aet: "AET",
	ar: "AR",
	gar: "GAR",
	grs: "GrS",
}

/** "Climate" colorMode block: basic/pasta/koppen classifications and the
 * GDD/GInt/PET/AET/AR map layers. Distinct from ClimateToggleSection, which
 * handles the separate temperature/rainfall/wind colorMode header block. */
export const ClimateModeSection: React.FC<ClimateModeSectionProps> = ({
	colorMode,
	setColorMode,
	climateExpanded,
	setClimateExpanded,
	climateSubMode,
	setClimateSubMode,
}) => {
	if (
		colorMode !== "climate" &&
		colorMode !== "realClimate" &&
		colorMode !== "pastaClimate" &&
		colorMode !== "koppenClimate" &&
		colorMode !== "realPastaClimate" &&
		colorMode !== "realKoppenClimate" &&
		colorMode !== "eu5Climate" &&
		!isClimateLayerMode(colorMode)
	) {
		return null
	}
	return (
		<div>
			<CollapsibleSectionHeader
				title="Climate"
				expanded={climateExpanded}
				onToggle={() => setClimateExpanded((v) => !v)}
			/>
			{climateExpanded && (
				<div className="mt-1.5 space-y-1.5">
					<RadioGroup
						label="Climate mode"
						orientation="horizontal"
						options={[
							{ value: "basic" as const, label: "Basic" },
							{ value: "pasta" as const, label: "Pasta" },
							{ value: "koppen" as const, label: "Koppen" },
							...CLIMATE_LAYER_MODES.map((layer) => ({
								value: layer,
								label: CLIMATE_LAYER_LABELS[layer],
							})),
						]}
						value={climateSubMode}
						onChange={(v) => {
							setClimateSubMode(v)
							if (isClimateLayerMode(v)) {
								setColorMode(v)
								return
							}
							const observed =
								colorMode === "realClimate" ||
								colorMode === "realPastaClimate" ||
								colorMode === "realKoppenClimate"
							setColorMode(
								v === "basic"
									? observed
										? "realClimate"
										: "climate"
									: v === "pasta"
										? observed
											? "realPastaClimate"
											: "pastaClimate"
										: observed
											? "realKoppenClimate"
											: "koppenClimate",
							)
						}}
					/>
				</div>
			)}
		</div>
	)
}
