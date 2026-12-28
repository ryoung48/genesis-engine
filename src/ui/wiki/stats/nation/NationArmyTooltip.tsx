import { Swatch } from "@/ui/components/primitives/Swatch"
import { uiTokens } from "@/ui/components/tokens"
import type {
	NationArmyRow,
	NationArmyTooltipProps,
} from "@/ui/wiki/stats/nation/types"

function Reason({ reason }: Pick<NationArmyRow, "reason">) {
	return reason ? <p className={uiTokens.wiki.armyReason}>{reason}</p> : null
}

export function NationArmyTooltip({ army }: NationArmyTooltipProps) {
	return (
		<div className={uiTokens.wiki.armyTooltip}>
			<p className={uiTokens.type.titleSm}>Army makeup</p>
			{army.map((service) => (
				<section key={service.key} className={uiTokens.wiki.armyService}>
					<div className={`${uiTokens.wiki.row} ${uiTokens.type.titleSm}`}>
						<h3 className="inline-flex items-center gap-1">
							<Swatch color={service.color} />
							{service.name}
						</h3>
						<span className={uiTokens.type.valueSm}>{service.share}</span>
					</div>
					<div className={uiTokens.wiki.armyUnits}>
						<Reason reason={service.reason} />
					</div>
					<ul className={uiTokens.wiki.armyUnits}>
						{service.units.map((unit) => (
							<li key={unit.key}>
								<div className={uiTokens.wiki.row}>
									<span>{unit.name}</span>
									<span className={uiTokens.type.valueSm}>{unit.share}</span>
								</div>
								<Reason reason={unit.reason} />
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	)
}
