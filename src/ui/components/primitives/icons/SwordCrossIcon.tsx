import React from "react"
import { SWORD_CROSS_ICON_PATH } from "@/ui/components/primitives/icons/sword-cross-icon-path"

export const SwordCrossIcon: React.FC<React.SVGProps<SVGSVGElement>> = (
	props,
) => (
	<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
		<path d={SWORD_CROSS_ICON_PATH} />
	</svg>
)
