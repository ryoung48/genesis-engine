import { EntityChip } from "@/ui/components/composites/EntityChip"
import { uiTokens } from "@/ui/components/tokens"
import { ProvinceLinkRow } from "@/ui/wiki/province/ProvinceLinkRow"
import type { ProvinceEconomySectionProps } from "@/ui/wiki/province/types"
import { renderStatGrid } from "@/ui/wiki/shared/ui-atoms"

const GOOD_LABEL = `w-16 shrink-0 ${uiTokens.type.caption} ${uiTokens.text.subtle}`

export function ProvinceEconomySection({
	economy,
}: ProvinceEconomySectionProps) {
	const { settlement, goods, market } = economy
	return (
		<div className="space-y-3">
			<div className={uiTokens.wiki.stats}>
				{renderStatGrid([{ label: "Settlement", value: settlement }])}
				{market ? <ProvinceLinkRow {...market} /> : null}
			</div>
			<div className={`flex items-baseline gap-2 ${uiTokens.wiki.body}`}>
				<span className={GOOD_LABEL}>Makes</span>
				<div className="flex flex-wrap gap-x-3 gap-y-1">
					{goods.map((good) => (
						<EntityChip
							key={good.name}
							name={good.name}
							color={good.color}
							title={good.title}
							trailing={
								<span className={uiTokens.text.subtle}>{good.detail}</span>
							}
						/>
					))}
				</div>
			</div>
		</div>
	)
}
