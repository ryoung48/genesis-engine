import React from "react"
import { CELLS } from "@/model/starreach/panels/cells"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { CalendarDate } from "@/model/starreach/tick/types"
import type {
	EmpireSummary,
	JumpProgress,
	SpeedIndex,
} from "@/model/starreach/worker-protocol/types"

import { ProgressBar } from "@/ui/components/primitives/ProgressBar"
import { cx } from "@/ui/components/lib"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import { Icon } from "@/ui/starreach/icons/Icon"
import { ICONS } from "@/ui/starreach/icons/paths"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import { Segmented } from "@/ui/starreach/kit/Segmented"
import { ExplainValue } from "@/ui/starreach/panels/ExplainValue"
import type { ExplainSource } from "@/ui/starreach/types"

const SPEED_OPTIONS = [
	{ value: "0", label: "1", ariaLabel: "Speed 1" },
	{ value: "1", label: "2", ariaLabel: "Speed 2" },
	{ value: "2", label: "3", ariaLabel: "Speed 3" },
	{ value: "3", label: "4", ariaLabel: "Speed 4" },
	{ value: "4", label: "5", ariaLabel: "Speed 5" },
] as const

const FOG_OPTIONS = [
	{ value: "all", label: "Galaxy" },
	{ value: "empire", label: "Empire" },
] as const

const TOP_BAR_RESOURCES: readonly ResourceId[] = [
	"energy",
	"minerals",
	"food",
	"consumer-goods",
	"alloys",
	"unity",
	"influence",
	"trade",
]

interface TopBarProps {
	date: CalendarDate
	speedIndex: SpeedIndex
	paused: boolean
	summary: EmpireSummary | null
	fogged: boolean
	jump: JumpProgress | null
	source: ExplainSource
	onSpeed: (speedIndex: SpeedIndex) => void
	onPaused: (paused: boolean) => void
	onFog: (fogged: boolean) => void
}

export const TopBar: React.FC<TopBarProps> = ({
	date,
	speedIndex,
	paused,
	summary,
	fogged,
	jump,
	source,
	onSpeed,
	onPaused,
	onFog,
}) => (
	<div className={uiStarreach.topBar}>
		<div className={uiStarreach.topBarGroup}>
			<strong className="sr-wordmark">✦ Starreach</strong>
			<span className={uiStarreach.date}>{FORMAT.date(date)}</span>
			<ActionButton
				title="Pause or resume (Space)"
				variant="primary"
				selected={paused}
				onClick={() => onPaused(!paused)}
			>
				{paused ? "Resume" : "Pause"}
			</ActionButton>
			<Segmented
				options={SPEED_OPTIONS}
				value={String(speedIndex) as (typeof SPEED_OPTIONS)[number]["value"]}
				isActive={(value) => !paused && value === String(speedIndex)}
				onChange={(value) => onSpeed(Number(value) as SpeedIndex)}
			/>
		</div>
		<div className={uiStarreach.topBarDivider} />
		<div className={uiStarreach.topBarStats}>
			{summary === null
				? null
				: TOP_BAR_RESOURCES.map((resource) => {
						const icon = ICONS.forResource(resource)
						return (
							<span
								key={resource}
								className={uiStarreach.chip}
								title={CELLS.resource(resource)}
							>
								{icon === null ? (
									<span className="text-slate-400">{CELLS.resource(resource)}</span>
								) : (
									<Icon id={icon} label={CELLS.resource(resource)} />
								)}
								<span>{CELLS.number(summary.resources[resource])}</span>
								<span
									className={cx(
										uiStarreach.chipNet,
										uiStarreach.net[
											FORMAT.netTone({ value: summary.net[resource] })
										],
									)}
								>
									<ExplainValue
										text={CELLS.signed(summary.net[resource])}
										request={{
											scope: { kind: "empire", empire: summary.empire },
											key: `income:${resource}`,
										}}
										source={source}
									/>
								</span>
							</span>
						)
					})}
		</div>
		<div className={uiStarreach.topBarGroup}>
			{jump === null ? null : (
				<ProgressBar
					label="Jumping"
					percent={(100 * jump.day) / Math.max(jump.target, 1)}
					className="w-32 text-slate-300"
				/>
			)}
			<Segmented
				options={FOG_OPTIONS}
				value={fogged ? "empire" : "all"}
				onChange={(value) => { if ((value === "empire") !== fogged) onFog(value === "empire") }}
			/>
		</div>
	</div>
)
