import React, { createContext } from "react"
import { IconButton } from "@/ui/components/primitives/IconButton"

export const WikiCloseContext = createContext<(() => void) | null>(null)

export const WikiCloseButton: React.FC<{ onClick: () => void }> = ({
	onClick,
}) => (
	<IconButton
		tone="overlay"
		size="xs"
		onClick={onClick}
		title="Hide generation panel"
		aria-label="Hide generation panel"
	>
		<svg
			width="12"
			height="12"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
		>
			<line x1="18" y1="6" x2="6" y2="18" />
			<line x1="6" y1="6" x2="18" y2="18" />
		</svg>
	</IconButton>
)
