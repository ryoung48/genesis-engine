import { Swatch } from "@/ui/components/primitives/Swatch"
import { uiTokens } from "@/ui/components/tokens"
import type { NationArmyTooltipProps } from "@/ui/wiki/stats/nation/types"

export function NationArmyTooltip({ army }: NationArmyTooltipProps) {
	return (
		<ul className={uiTokens.wiki.armyTooltip}>
			{army.map(({ key, name, share, color, units }) => (
				<li key={key}>
					<span className={uiTokens.wiki.armyService}>
						<Swatch color={color} />
						{name} {share}:
					</span>{" "}
					{units}
				</li>
			))}
		</ul>
	)
}
