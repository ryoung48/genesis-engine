import React from "react"
import { SegmentedControl } from "@/ui/components/primitives/SegmentedControl"
import { uiTokens } from "@/ui/components/tokens"
import type { GalaxyMapMode } from "@/ui/genesis/galaxy/view/portedGalaxyParams"

const OPTIONS: ReadonlyArray<{ value: GalaxyMapMode; label: string }> = [
	{ value: "stars", label: "Stars" },
	{ value: "nations", label: "Nations" },
	{ value: "cultures", label: "Cultures" },
]

const STATION_LEGEND = [
	{ group: "industry", glyph: "△", label: "Mining or fuel" },
	{ group: "outpost", glyph: "□", label: "Outpost" },
	{ group: "trade", glyph: "⬡", label: "Trade hub" },
	{ group: "habitat", glyph: "+", label: "Habitat" },
	{ group: "independent", glyph: "▽", label: "Independent" },
	{ group: "pirate", glyph: "×", label: "Pirate haven" },
] as const

interface GalaxyMapModeControlProps {
	mode: GalaxyMapMode
	showCapitalMarkers: boolean
	showColonyMarkers: boolean
	showStationMarkers: boolean
	showSectorBoundaries: boolean
	onModeChange: (mode: GalaxyMapMode) => void
}

export const GalaxyMapModeControl: React.FC<GalaxyMapModeControlProps> = ({
	mode,
	showCapitalMarkers,
	showColonyMarkers,
	showStationMarkers,
	showSectorBoundaries,
	onModeChange,
}) => (
	<div className="absolute top-3 left-1/2 z-20 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-2">
		<SegmentedControl
			options={OPTIONS}
			value={mode}
			onChange={onModeChange}
			tone="overlay"
			size="sm"
		/>
		{mode === "nations" &&
			(showSectorBoundaries || showCapitalMarkers || showColonyMarkers) && (
				<div
					className={`${uiTokens.surface.overlay} ${uiTokens.type.controlSm} ${uiTokens.radius.sm} flex items-center gap-3 px-2 py-1`}
				>
					{showSectorBoundaries && (
						<span className="flex items-center gap-1">
							<span className="w-4 border-t border-dotted border-slate-300" />
							Sector boundary
						</span>
					)}
					{showCapitalMarkers && (
						<>
							<span className="flex items-center gap-1">
								<span className={uiTokens.text.sectorCapital}>⌜⌝</span>Sector
								capital
							</span>
							<span className="flex items-center gap-1">
								<span className={uiTokens.text.nationCapital}>◇</span>Nation
								capital
							</span>
						</>
					)}
					{showColonyMarkers && (
						<span className="flex items-center gap-1">
							<span className={uiTokens.text.colony}>○</span>Colony
						</span>
					)}
				</div>
			)}
		{mode === "nations" && showStationMarkers && (
			<div
				className={`${uiTokens.surface.overlay} ${uiTokens.type.controlSm} ${uiTokens.radius.sm} flex items-center gap-3 whitespace-nowrap px-2 py-1`}
			>
				{STATION_LEGEND.map(({ group, glyph, label }) => (
					<span key={group} className="flex items-center gap-1">
						<span className={uiTokens.text.station[group]}>{glyph}</span>
						{label}
					</span>
				))}
			</div>
		)}
	</div>
)
