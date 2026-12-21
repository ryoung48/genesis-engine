import { TEXT } from "@/model/shared/text"
import { CELLS } from "@/model/starreach/panels/cells"
import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { uiStarreach } from "@/ui/components/tokens"
import type { FleetSpeedProps } from "./types"

function percent(value: number) {
	return CELLS.signed(100 * value) + "%"
}

export function FleetSpeeds({ stats }: FleetSpeedProps) {
	const { survey } = stats
	const styles = uiStarreach.tooltip
	const lines = (items: typeof stats.components) => items.map(({ source, value }, index) => (
		<div className={styles.line} key={source + index}>
			<span className={styles.source}>{source}</span>
			<span className={styles.value}>{percent(value)}</span>
		</div>
	))
	const movement = (
		<div className="flex min-w-40 flex-col gap-0.5">
			<strong>Slowest ship · {stats.ship === "survey" ? "Science ship" : TEXT.words(stats.ship)}</strong>
			<span>Base speed {CELLS.number(stats.hull)}</span>
			{lines(stats.components)}
			{stats.components.length > 0 && <span>Design speed {CELLS.number(stats.base)}</span>}
			{lines(stats.modifiers)}
			{!stats.modifiers.length && stats.cloak === 1 && stats.system === 1 && <span>No active speed modifiers</span>}
			{stats.limited && <span>Minimum speed factor 10%</span>}
			{stats.cloak !== 1 && <span>Cloaking {percent(stats.cloak - 1)}</span>}
			{stats.system !== 1 && <span>Star system {percent(stats.system - 1)}</span>}
			<strong>{CELLS.number(stats.perDay)} system units per day</strong>
		</div>
	)
	return (
		<>
			<dt>Sublight speed</dt>
			<dd>
				<FloatingTooltip content={movement}>
					<span className={styles.explained}>{CELLS.number(stats.speed)}</span>
				</FloatingTooltip>
			</dd>
			{survey && (
				<>
					<dt>Survey speed</dt>
					<dd>
						<FloatingTooltip content={
							<div className="flex min-w-40 flex-col gap-0.5">
								<strong>Survey speed</strong>
								<span>Base {CELLS.number(survey.base)} progress per day</span>
								{lines(survey.modifiers)}
								{!survey.modifiers.length && <span>No active survey modifiers</span>}
								<span>{CELLS.number(survey.rate)} per day · {CELLS.number(survey.work)} required</span>
								<strong>{survey.days === null ? "No progress" : survey.days + " days per body"}</strong>
								<span>Excludes travel. Requires a scientist.</span>
							</div>
						}>
							<span className={styles.explained}>{CELLS.number(100 * survey.rate / survey.base)}%</span>
						</FloatingTooltip>
					</dd>
				</>
			)}
		</>
	)
}
