import { Swatch } from "@/ui/components/primitives/Swatch"
import { uiTokens } from "@/ui/components/tokens"
import type { NationForceTooltipProps } from "@/ui/wiki/stats/nation/types"

export function NationForceTooltip({ groups }: NationForceTooltipProps) {
	return (
		<ul className={uiTokens.wiki.forceTooltip}>
			{groups.map(({ key, name, size, color, units }) => (
				<li key={key}>
					<div className={uiTokens.wiki.forceGroup}>
						<span className="inline-flex items-center gap-1">
							<Swatch color={color} />
							{name}
						</span>
						<span>{size}</span>
					</div>
					<ul className={uiTokens.wiki.forceUnits}>
						{units.map((unit) => (
							<li key={unit.name} className={uiTokens.wiki.row}>
								<span>{unit.name}</span>
								<span>{unit.size}</span>
							</li>
						))}
					</ul>
				</li>
			))}
		</ul>
	)
}
