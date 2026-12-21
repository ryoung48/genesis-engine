import React from "react"
import { cx } from "@/ui/components/lib"
import { ChevronIcon } from "@/ui/components/primitives/icons/ChevronIcon"
import { uiStarreach } from "@/ui/components/tokens"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"

// [JUSTIFICATION] optional: count, onToggle and className are set only by cards that show a total, collapse or need a layout class.
interface CardProps {
	title: string
	count?: number
	collapsed?: boolean
	onToggle?: () => void
	className?: string
	children?: React.ReactNode
}

export const Card: React.FC<CardProps> = ({ title, count, collapsed = false, onToggle, className, children }) => (
	<section className={cx(uiStarreach.card, className)}>
		<header className={uiStarreach.cardHeader}>
			<h2 className={uiStarreach.cardTitle}>{title}</h2>
			{count === undefined ? null : <span className={uiStarreach.cardCount}>{count}</span>}
			{onToggle === undefined ? null : (
				<ActionButton variant="ghost" className={uiStarreach.collapse} onClick={onToggle} aria-expanded={!collapsed} aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}>
					<ChevronIcon direction={collapsed ? "down" : "up"} className="h-3 w-3" />
				</ActionButton>
			)}
		</header>
		{collapsed ? null : children}
	</section>
)
