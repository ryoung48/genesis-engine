import { SLIDER_RANGES } from "@/model/pipelines/genesis-params/ranges"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { ChevronIcon } from "@/ui/components/primitives/icons/ChevronIcon"
import { uiTokens } from "@/ui/components/tokens"
import type { TechLevelJumpProps } from "@/ui/wiki/shared/types"

function eraOptions() {
	const { min, max, step } = SLIDER_RANGES.targetTechLevel
	const levels = new Set<number>([max])
	let previous = ""
	for (let i = 0; i <= Math.round((max - min) / step); i++) {
		const value = Number((min + i * step).toFixed(2))
		const era = TECH_LEVEL.describe({ techLevel: value })
		if (era !== previous || Number.isInteger(value)) levels.add(value)
		previous = era
	}
	return [...levels].sort((a, b) => a - b)
}

const levels = eraOptions()

export function TechLevelJump({ editor }: TechLevelJumpProps) {
	const current = Number(editor.value.toFixed(2))
	return (
		<span className={uiTokens.wiki.jumpControl}>
			{TECH_LEVEL.describe({ techLevel: current })}
			<ChevronIcon className="size-3 shrink-0" />
			<select
				aria-label="Jump to era"
				className="absolute inset-0 size-full cursor-pointer opacity-0"
				value={current}
				onChange={(event) => editor.set(Number(event.currentTarget.value))}
			>
				{(levels.includes(current)
					? levels
					: [...levels, current].sort((a, b) => a - b)
				).map((level) => (
					<option key={level} value={level} hidden={level === 3.15}>
						TL {level.toFixed(2)} · {TECH_LEVEL.describe({ techLevel: level })}
					</option>
				))}
			</select>
		</span>
	)
}
