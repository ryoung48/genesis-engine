import { EntityChip } from "@/ui/components/composites/EntityChip"
import { uiTokens } from "@/ui/components/tokens"
import { ProvinceLinkRow } from "@/ui/wiki/province/ProvinceLinkRow"
import type { ProvinceEconomySectionProps } from "@/ui/wiki/province/types"
import { renderStatGrid } from "@/ui/wiki/shared/ui-atoms"

const FLOW_LABEL = `w-16 shrink-0 ${uiTokens.type.caption} ${uiTokens.text.subtle}`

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
				{economy.market ? <ProvinceLinkRow {...economy.market} /> : null}
			</div>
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
											<span className={uiTokens.text.subtle}>
												{good.detail}
											</span>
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
