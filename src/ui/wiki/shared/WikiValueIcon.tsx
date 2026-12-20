import { uiTokens } from "@/ui/components/tokens"
import type { WikiValueIconProps } from "@/ui/wiki/shared/types"
import { valueIcons } from "@/ui/wiki/shared/value-icons"

export function WikiValueIcon({ label, color }: WikiValueIconProps) {
	const Icon = valueIcons[label.split(" (")[0]]
	return (
		<span
			aria-hidden="true"
			className={uiTokens.wiki.valueIcon}
			style={{ color }}
		>
			{Icon ? <Icon /> : label[0]}
		</span>
	)
}
