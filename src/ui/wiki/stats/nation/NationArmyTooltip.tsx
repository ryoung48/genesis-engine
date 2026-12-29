import { Swatch } from "@/ui/components/primitives/Swatch"
import { uiTokens } from "@/ui/components/tokens"
import type { NationArmyTooltipProps } from "@/ui/wiki/stats/nation/types"

export function NationArmyTooltip({ army }: NationArmyTooltipProps) {
	return (
		<ul className={uiTokens.wiki.armyTooltip}>
			{army.map(({ key, name, share, color, units }) => (
				<li key={key}>
					<div className={uiTokens.wiki.armyService}>
						<span className="inline-flex items-center gap-1">
							<Swatch color={color} />
							{name}
						</span>
						<span>{share}</span>
					</div>
					<ul className={uiTokens.wiki.armyUnits}>
						{units.map((unit) => (
							<li key={unit.name} className={uiTokens.wiki.row}>
								<span>{unit.name}</span>
								<span>{unit.share}</span>
							</li>
						))}
					</ul>
				</li>
			))}
		</ul>
	)
}
