import React from "react"
import { cx } from "@/ui/components/lib"
import { uiStarreach } from "@/ui/components/tokens"

type ActionVariant = "solid" | "ghost" | "primary"
type ActionSize = "sm" | "md"

// [JUSTIFICATION] optional: each has a default that covers the common button.
interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: ActionVariant
	size?: ActionSize
	selected?: boolean
}

export const ActionButton: React.FC<ActionButtonProps> = ({ variant = "solid", size = "sm", selected = false, className, type = "button", ...props }) => (
	<button
		type={type}
		aria-pressed={selected ? true : undefined}
		className={cx(uiStarreach.button.base, uiStarreach.button.size[size], uiStarreach.button[variant][selected ? "selected" : "idle"], className)}
		{...props}
	/>
)
