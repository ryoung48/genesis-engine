import React from "react"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import {
	DEFAULT_TITLES_MODE,
	isTitlesNationMode,
	type NationMapMode,
	TITLE_BORDER_TIERS,
	type TitleBorderTier,
	type TitlesNationMode,
} from "@/ui/genesis/shared/map-modes"
import { SwatchDropdown } from "./SwatchDropdown"
import type { LabelMode } from "./types"

export interface NationsModeSectionProps {
	colorMode: ColorMode
	nationMode: NationMapMode
	setNationMode: (v: NationMapMode) => void
	titleBorderTiers: readonly TitleBorderTier[]
	setTitleBorderTiers: (tiers: TitleBorderTier[]) => void
	showNationBorders: boolean
	setShowNationBorders: (v: boolean) => void
	showDistrictBorders: boolean
	setShowDistrictBorders: (v: boolean) => void
	showInfrastructure: boolean
	setShowInfrastructure: (v: boolean) => void
	labelMode: LabelMode
	setLabelMode: (v: LabelMode) => void
	isEarthImport: boolean
}

const POLITICAL_MODE_OPTIONS: ReadonlyArray<{
	value: NationMapMode
	label: string
}> = [
	{ value: "borders", label: "Nations" },
	{ value: "government", label: "Government" },
	{ value: "subjects", label: "Subjects" },
	{ value: "dynasty", label: "Dynasty" },
	{ value: DEFAULT_TITLES_MODE, label: "Titles" },
]

const TITLE_MODE_OPTIONS: ReadonlyArray<{
	value: TitlesNationMode
	label: string
	rgb: null
}> = [
	{ value: "titlesBarony", label: "Barony", rgb: null },
	{ value: "titlesCounty", label: "County", rgb: null },
	{ value: "titlesDuchy", label: "Duchy", rgb: null },
	{ value: "titlesKingdom", label: "Kingdom", rgb: null },
	{ value: "titlesEmpire", label: "Empire", rgb: null },
	{ value: "titlesHegemony", label: "Hegemony", rgb: null },
	{ value: "titlesRanks", label: "Ranks", rgb: null },
]

const TIER_LABELS: Record<TitleBorderTier, string> = {
	barony: "Barony",
	county: "County",
	duchy: "Duchy",
	kingdom: "Kingdom",
	empire: "Empire",
	hegemony: "Hegemony",
}

export const NationsModeSection: React.FC<NationsModeSectionProps> = ({
	colorMode,
	nationMode,
	setNationMode,
	titleBorderTiers,
	setTitleBorderTiers,
	showNationBorders,
	setShowNationBorders,
	showDistrictBorders,
	setShowDistrictBorders,
	showInfrastructure,
	setShowInfrastructure,
	labelMode,
	setLabelMode,
	isEarthImport,
}) => {
	if (
		colorMode !== "nations" ||
		(!isTitlesNationMode(nationMode) &&
			nationMode !== "borders" &&
			nationMode !== "government" &&
			nationMode !== "dynasty" &&
			nationMode !== "subjects")
	)
		return null
	return (
		<div className="space-y-1.5">
			<RadioGroup
				label="Political mode"
				orientation="horizontal"
				options={POLITICAL_MODE_OPTIONS}
				value={
					isTitlesNationMode(nationMode) ? DEFAULT_TITLES_MODE : nationMode
				}
				onChange={setNationMode}
			/>
			{isTitlesNationMode(nationMode) && (
				<>
					<SwatchDropdown
						label="Title tier"
						options={TITLE_MODE_OPTIONS}
						value={nationMode}
						onChange={setNationMode}
					/>
					<div className="border-t border-white/10 pt-1.5">
						<div className="mb-1 text-[11px] font-medium text-slate-400">
							Borders
						</div>
						<div className="grid grid-cols-2 gap-x-4 gap-y-1">
							{TITLE_BORDER_TIERS.map((tier) => (
								<ToggleRow
									key={tier}
									label={TIER_LABELS[tier]}
									checked={titleBorderTiers.includes(tier)}
									onChange={(checked) =>
										setTitleBorderTiers(
											TITLE_BORDER_TIERS.filter((entry) =>
												entry === tier
													? checked
													: titleBorderTiers.includes(entry),
											),
										)
									}
								/>
							))}
						</div>
					</div>
				</>
			)}
			<ToggleRow
				label="Borders"
				checked={showNationBorders}
				onChange={setShowNationBorders}
			/>
			<ToggleRow
				label="Districts"
				checked={showDistrictBorders}
				onChange={setShowDistrictBorders}
			/>
			<ToggleRow
				label="Infrastructure"
				checked={showInfrastructure}
				onChange={setShowInfrastructure}
			/>
			{nationMode === "borders" && (
				<ToggleRow
					label="Nation names"
					checked={labelMode.nations}
					onChange={(checked) =>
						setLabelMode({ ...labelMode, nations: checked })
					}
				/>
			)}
			{nationMode === "dynasty" && (
				<ToggleRow
					label="Dynasty names"
					checked={labelMode.dynasty}
					onChange={(checked) =>
						setLabelMode({ ...labelMode, dynasty: checked })
					}
				/>
			)}
			<ToggleRow
				label="Heraldry"
				checked={labelMode.heraldry}
				onChange={(checked) =>
					setLabelMode({ ...labelMode, heraldry: checked })
				}
			/>
			{!isEarthImport && (
				<ToggleRow
					label="Script"
					checked={labelMode.script}
					onChange={(checked) =>
						setLabelMode({ ...labelMode, script: checked })
					}
				/>
			)}
		</div>
	)
}
