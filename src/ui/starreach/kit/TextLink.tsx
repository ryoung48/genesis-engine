import React from "react"
import { cx } from "@/ui/components/lib"
import { uiStarreach } from "@/ui/components/tokens"

export const TextLink: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, type = "button", ...props }) => (
	<button type={type} className={cx(uiStarreach.link, className)} {...props} />
)
