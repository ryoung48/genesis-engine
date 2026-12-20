import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { uiTokens } from "@/ui/components/tokens"
import type { WikiHelpTermRowProps } from "@/ui/wiki/shared/types"
import { WikiValueIcon } from "@/ui/wiki/shared/WikiValueIcon"

export function WikiHelpTermRow({ title, terms }: WikiHelpTermRowProps) {
	if (terms.length === 0) return null
	return (
		<section className={uiTokens.wiki.inlineGroup}>
			<h2 className={uiTokens.type.titleSm}>{title}</h2>
			<ul className={uiTokens.wiki.entityList}>
				{terms.map(({ label, description, color }) => (
					<li key={label}>
						<FloatingTooltip
							content={
								<span className={uiTokens.wiki.helpTooltip}>{description}</span>
							}
						>
							<span className="inline-flex items-center gap-1">
								<WikiValueIcon label={label} color={color} />
								<span className={uiTokens.wiki.helpTerm}>{label}</span>
							</span>
						</FloatingTooltip>
					</li>
				))}
			</ul>
		</section>
	)
}
