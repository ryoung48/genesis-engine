import React from "react"
import type { MapMode } from "@/model/starreach/views/types"
import { cx } from "@/ui/components/lib"
import { uiStarreach } from "@/ui/components/tokens"
import { Segmented } from "@/ui/starreach/kit/Segmented"

const OPTIONS: readonly { value: MapMode; label: string; needsEmpire: boolean }[] = [
	{ value: "ownership", label: "Ownership", needsEmpire: false },
	{ value: "diplomacy", label: "Diplomacy", needsEmpire: true },
	{ value: "wars", label: "Wars", needsEmpire: true },
	{ value: "federations", label: "Federations", needsEmpire: false },
	{ value: "economy", label: "Economy", needsEmpire: false },
]

interface MapModeBarProps {
	mode: MapMode
	hasViewer: boolean
	onMode: (mode: MapMode) => void
}

export const MapModeBar: React.FC<MapModeBarProps> = ({ mode, hasViewer, onMode }) => (
	<div className={cx(uiStarreach.cardFloat, uiStarreach.map.modeBar)}>
		<Segmented
			options={OPTIONS.map((option) => ({
				value: option.value,
				label: option.label,
				disabled: option.needsEmpire && !hasViewer,
				title: option.needsEmpire && !hasViewer ? "Needs an empire view" : undefined,
			}))}
			value={mode}
			onChange={onMode}
		/>
	</div>
)
