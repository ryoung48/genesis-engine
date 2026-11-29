import React from "react"
import { CollapsibleSectionHeader } from "@/ui/components/composites/CollapsibleSectionHeader"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import {
	DEFAULT_TITLES_MODE,
	isTitlesNationMode,
	type NationMapMode,
	TITLE_BORDER_TIERS,
	type TitlesNationMode,
	type TitleBorderTier,
} from "@/ui/genesis/shared/map-modes"
import { SwatchDropdown } from "./SwatchDropdown"

export interface NationsModeSectionProps {
	colorMode: ColorMode
	nationMode: NationMapMode
	setNationMode: (v: NationMapMode) => void
	nationsExpanded: boolean
	setNationsExpanded: (v: boolean | ((prev: boolean) => boolean)) => void
	titleBorderTiers: readonly TitleBorderTier[]
	setTitleBorderTiers: (tiers: TitleBorderTier[]) => void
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
	nationsExpanded,
	setNationsExpanded,
	titleBorderTiers,
	setTitleBorderTiers,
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
		<div>
			<CollapsibleSectionHeader
				title="Political"
				expanded={nationsExpanded}
				onToggle={() => setNationsExpanded((v) => !v)}
			/>
			{nationsExpanded && (
				<div className="mt-1.5 space-y-1.5">
					<RadioGroup
						label="Political mode"
						orientation="horizontal"
						options={POLITICAL_MODE_OPTIONS}
						value={
							isTitlesNationMode(nationMode)
								? DEFAULT_TITLES_MODE
								: nationMode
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
				</div>
			)}
		</div>
	)
}
