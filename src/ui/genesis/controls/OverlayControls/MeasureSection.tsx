import React from "react"
import { MapMarkerPathIcon } from "@/ui/components/primitives/icons/MapMarkerPathIcon"
import { RulerIcon } from "@/ui/components/primitives/icons/RulerIcon"
import { SegmentedControl } from "@/ui/components/primitives/SegmentedControl"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"
import { formatDistance } from "@/ui/genesis/shared/ui-format"
import type { MeasureMode } from "./types"

const LAND_TRAVEL_KM_PER_DAY = 30
const SEA_TRAVEL_KM_PER_DAY = 100

function formatTravelTime(days: number): string {
	if (days < 30) return `${days}d`
	const months = Math.floor(days / 30)
	const remainingDays = days % 30
	if (months < 12) {
		return remainingDays > 0 ? `${months}m ${remainingDays}d` : `${months}m`
	}
	const years = Math.floor(months / 12)
	const remainingMonths = months % 12
	const parts: string[] = []
	if (years > 0) parts.push(`${years}y`)
	if (remainingMonths > 0) parts.push(`${remainingMonths}m`)
	if (remainingDays > 0) parts.push(`${remainingDays}d`)
	return parts.join(" ")
}

function formatTravelRateLabel(
	kmPerDay: number,
	unitSystem: UnitSystem,
): string {
	return `(${formatDistance(kmPerDay, unitSystem)}/day)`
}

export interface MeasureSectionProps {
	pathfindingLand: boolean
	setPathfindingLand: (v: boolean) => void
	pathfindingSea: boolean
	setPathfindingSea: (v: boolean) => void
	pathfindingResult: {
		distanceKm: number
		landKm: number
		seaKm: number
		travelDays: number
	} | null
	unitSystem: UnitSystem
}

interface MeasureToggleProps {
	measureMode: MeasureMode
	setMeasureMode: (v: MeasureMode) => void
}

export const MeasureToggle: React.FC<MeasureToggleProps> = ({
	measureMode,
	setMeasureMode,
}) => (
	<SegmentedControl
		options={[
			{
				value: "ruler",
				label: <RulerIcon className="size-3" />,
				title: "Ruler",
				ariaLabel: "Ruler",
			},
			{
				value: "pathfinding",
				label: <MapMarkerPathIcon className="size-3" />,
				title: "Pathfinder",
				ariaLabel: "Pathfinder",
			},
		]}
		value={measureMode}
		onChange={(mode) => setMeasureMode(mode === measureMode ? "off" : mode)}
		tone="overlay"
		size="xs"
		className="justify-self-center"
	/>
)

export const MeasureSection: React.FC<MeasureSectionProps> = ({
	pathfindingLand,
	setPathfindingLand,
	pathfindingSea,
	setPathfindingSea,
	pathfindingResult,
	unitSystem,
}) => {
	return (
		<div className="space-y-1.5">
			<ToggleRow
				label={
					<>
						Land Travel{" "}
						{formatTravelRateLabel(LAND_TRAVEL_KM_PER_DAY, unitSystem)}
					</>
				}
				checked={pathfindingLand}
				onChange={setPathfindingLand}
			/>
			<ToggleRow
				label={
					<>
						Sea Travel{" "}
						{formatTravelRateLabel(SEA_TRAVEL_KM_PER_DAY, unitSystem)}
					</>
				}
				checked={pathfindingSea}
				onChange={setPathfindingSea}
			/>
			{pathfindingResult && (
				<div className="rounded bg-white/5 px-2 py-1.5 font-mono text-[10px] text-slate-300">
					<div>
						Distance: {formatDistance(pathfindingResult.distanceKm, unitSystem)}
					</div>
					<div>
						Land: {formatDistance(pathfindingResult.landKm, unitSystem)}
					</div>
					<div>Sea: {formatDistance(pathfindingResult.seaKm, unitSystem)}</div>
					<div>
						Travel time: ~{formatTravelTime(pathfindingResult.travelDays)}
					</div>
				</div>
			)}
		</div>
	)
}
