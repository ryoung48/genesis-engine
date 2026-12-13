import { EntityChip } from "@/ui/components/composites/EntityChip"
import { ProgressBar } from "@/ui/components/primitives/ProgressBar"
import { uiTokens } from "@/ui/components/tokens"
import type { ProvinceEconomySectionProps } from "@/ui/wiki/province/types"
import { renderStatGrid } from "@/ui/wiki/shared/ui-atoms"

const FLOW_LABEL = `w-10 shrink-0 ${uiTokens.type.caption} ${uiTokens.text.subtle}`

export function ProvinceEconomySection({
	economy,
}: ProvinceEconomySectionProps) {
	return (
		<div className="space-y-3">
			<div className={uiTokens.wiki.stats}>
				{renderStatGrid([
					{ label: "Settlement", value: economy.settlement },
					...economy.stats,
				])}
				<span className={`${uiTokens.type.caption} ${uiTokens.text.subtle}`}>
					Market
				</span>
				<div className={`flex ${uiTokens.wiki.body}`}>
					<EntityChip
						name={economy.market.name}
						color={economy.market.color}
						title={economy.market.title}
						onClick={economy.market.onClick}
					/>
				</div>
			</div>
			{economy.needsMet ? (
				<div className="space-y-1.5">
					<ProgressBar
						label={economy.needsMet.label}
						percent={economy.needsMet.percent}
					/>
					<div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
						{economy.needs.map((need) => (
							<ProgressBar
								key={need.label}
								label={need.label}
								percent={need.percent}
							/>
						))}
					</div>
				</div>
			) : null}
			{economy.flows.length > 0 ? (
				<div className={uiTokens.wiki.rows}>
					{economy.flows.map((flow) => (
						<div key={flow.label} className="flex items-baseline gap-2">
							<span className={FLOW_LABEL}>{flow.label}</span>
							<div
								className={`flex flex-wrap gap-x-2 gap-y-1 ${uiTokens.wiki.body}`}
							>
								{flow.goods.map((good) => (
									<EntityChip
										key={good.key}
										name={good.name}
										color={good.color}
										title={good.title}
										trailing={
											<span className={uiTokens.text.subtle}>{good.price}</span>
										}
									/>
								))}
							</div>
						</div>
					))}
				</div>
			) : null}
		</div>
	)
}
