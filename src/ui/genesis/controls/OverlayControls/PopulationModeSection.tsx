import React from "react"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import { getBaseMapMode } from "@/ui/genesis/shared/data-variant"
import {
	HEADCOUNT_MODE_OPTIONS,
	isHeadcountMode,
	isPopulationSocietyMode,
	POPULATION_MAP_MODE_OPTIONS,
	type ReligionMapMode,
	type SocietyMapMode,
} from "@/ui/genesis/shared/map-modes"
import { SwatchDropdown } from "./SwatchDropdown"
import type { PopulationModeSectionProps, SwatchDropdownOption } from "./types"

const RELIGION_VIEW_OPTIONS: SwatchDropdownOption<ReligionMapMode>[] = [
	{ value: "religions", label: "Faiths", rgb: null },
	{ value: "types", label: "Types", rgb: null },
]

const HEADCOUNT_OPTIONS = HEADCOUNT_MODE_OPTIONS.map(
	([value, label]): SwatchDropdownOption<SocietyMapMode> => ({
		value,
		label,
		rgb: null,
	}),
)

const MIGRATION_OPTIONS: SwatchDropdownOption<SocietyMapMode>[] = [
	{ value: "migration", label: "People", rgb: null },
	{ value: "farming", label: "Farming", rgb: null },
]

export const PopulationModeSection: React.FC<PopulationModeSectionProps> = ({
	colorMode,
	societyMode,
	setSocietyMode,
	availableModes,
	showMigrationRoutes,
	setShowMigrationRoutes,
	religionMode,
	setReligionMode,
	labelMode,
	setLabelMode,
}) => {
	if (
		getBaseMapMode(colorMode) !== "population" ||
		!isPopulationSocietyMode(societyMode)
	)
		return null
	return (
		<div className="space-y-1.5">
			<RadioGroup
				label="Demographics mode"
				orientation="horizontal"
				options={POPULATION_MAP_MODE_OPTIONS.filter(
					([value]) => value !== "farming" && availableModes.includes(value),
				).map(([value, label]) => ({
					value,
					label,
				}))}
				value={
					isHeadcountMode(societyMode)
						? "density"
						: societyMode === "farming"
							? "migration"
							: societyMode
				}
				onChange={setSocietyMode}
			/>
			{isHeadcountMode(societyMode) && (
				<SwatchDropdown
					label="Population"
					options={HEADCOUNT_OPTIONS}
					value={societyMode}
					onChange={setSocietyMode}
				/>
			)}
			{(societyMode === "migration" || societyMode === "farming") && (
				<SwatchDropdown
					label="Migration"
					options={MIGRATION_OPTIONS.filter(({ value }) =>
						availableModes.includes(value),
					)}
					value={societyMode}
					onChange={setSocietyMode}
				/>
			)}
			{societyMode === "culture" && (
				<ToggleRow
					label="Culture names"
					checked={labelMode.culture}
					onChange={(checked) =>
						setLabelMode({ ...labelMode, culture: checked })
					}
				/>
			)}
			{societyMode === "religion" && (
				<>
					<SwatchDropdown
						label="Religion"
						options={RELIGION_VIEW_OPTIONS}
						value={religionMode}
						onChange={setReligionMode}
					/>
					<ToggleRow
						label="Religion names"
						checked={labelMode.religion}
						onChange={(checked) =>
							setLabelMode({ ...labelMode, religion: checked })
						}
					/>
					<ToggleRow
						label="Sigils"
						checked={labelMode.sigils}
						onChange={(checked) =>
							setLabelMode({ ...labelMode, sigils: checked })
						}
					/>
				</>
			)}
			{societyMode === "migration" && (
				<ToggleRow
					label="Migration route"
					checked={showMigrationRoutes}
					onChange={setShowMigrationRoutes}
				/>
			)}
		</div>
	)
}
