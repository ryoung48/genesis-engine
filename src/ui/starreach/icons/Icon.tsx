import React from "react"
import { uiStarreach } from "@/ui/components/tokens"
import { ICONS } from "@/ui/starreach/icons/paths"
import type { IconId } from "@/ui/starreach/icons/paths/types"

interface IconProps {
	id: IconId
	// [JUSTIFICATION] optional: only strategic-resource glyphs carry a tint; every other icon uses the text color.
	tint?: string
	// [JUSTIFICATION] optional: icons next to a text label are decorative and get no accessible name.
	label?: string
	// [JUSTIFICATION] optional: callers use the shared medium size unless a denser row needs the small one.
	className?: string
}

export const Icon: React.FC<IconProps> = ({ id, tint, label, className }) => (
	<svg
		viewBox={`0 0 ${uiStarreach.icon.grid} ${uiStarreach.icon.grid}`}
		className={className ?? `${uiStarreach.icon.sizeMd} ${uiStarreach.icon.color}`}
		fill="none"
		stroke={tint === undefined || tint === "" ? "currentColor" : tint}
		strokeWidth={uiStarreach.icon.strokeWidth}
		strokeLinecap="round"
		strokeLinejoin="round"
		role={label === undefined ? "presentation" : "img"}
		aria-label={label}
	>
		{label === undefined ? null : <title>{label}</title>}
		<path d={ICONS.PATHS[id]} />
	</svg>
)
