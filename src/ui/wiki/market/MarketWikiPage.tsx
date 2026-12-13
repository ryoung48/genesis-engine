import { WikiPageHeader } from "@/ui/components/composites/WikiPageHeader"
import { ProgressBar } from "@/ui/components/primitives/ProgressBar"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiTokens } from "@/ui/components/tokens"
import type { MarketWikiPageProps } from "@/ui/wiki/market/types"
import { renderStatGrid } from "@/ui/wiki/shared/ui-atoms"
import { WikiTable } from "@/ui/wiki/shared/WikiTable"
import { WikiSection } from "@/ui/wiki/shared/WikiTimeline"

export function MarketWikiPage({ market }: MarketWikiPageProps) {
	return (
		<div className={uiTokens.wiki.page}>
			<WikiPageHeader
				title={market.title}
				accent={market.color}
				back={{ label: market.planetTitle, onClick: market.onBack }}
				meta="Market"
			/>
			<Surface tone="panelMuted" radius="xl" className="px-3 py-3">
				<div className="grid grid-cols-2 gap-x-3 gap-y-1">
					{renderStatGrid(market.stats)}
				</div>
			</Surface>
			<WikiSection title="Needs met">
				<div className="space-y-1.5">
					{market.needs.map((need) => (
						<ProgressBar
							key={need.label}
							label={<span className="capitalize">{need.label}</span>}
							percent={need.percent}
						/>
					))}
				</div>
			</WikiSection>
			<WikiSection title="Exports" meta="ducats per year">
				<WikiTable table={market.exports} />
			</WikiSection>
			<WikiSection title="Imports" meta="ducats per year">
				<WikiTable table={market.imports} />
			</WikiSection>
			<WikiSection title="Made goods" meta="per year">
				<WikiTable table={market.made} />
			</WikiSection>
		</div>
	)
}
