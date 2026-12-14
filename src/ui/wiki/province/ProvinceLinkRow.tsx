import { EntityChip } from "@/ui/components/composites/EntityChip"
import { uiTokens } from "@/ui/components/tokens"
import type { ProvinceWikiLink } from "@/ui/wiki/province/types"

export function ProvinceLinkRow({
	label,
	name,
	color,
	title,
	onClick,
}: ProvinceWikiLink) {
	return (
		<>
			<span className={`${uiTokens.type.caption} ${uiTokens.text.subtle}`}>
				{label}
			</span>
			<div className={`flex ${uiTokens.wiki.body}`}>
				<EntityChip name={name} color={color} title={title} onClick={onClick} />
			</div>
		</>
	)
}
