import React from "react"
import { InlineTextButton } from "@/ui/components/primitives/InlineTextButton"
import { Swatch } from "@/ui/components/primitives/Swatch"

interface EntityChipProps {
	name: string
	color: string | null
	onClick?: () => void

	// [JUSTIFICATION] Stripes mark indirect associations.
	striped?: boolean

	// [JUSTIFICATION] Inactive entries are dimmed.
	dimmed?: boolean
	// [JUSTIFICATION] Only lead entities in a list are emphasized.
	emphasized?: boolean
	title?: string
	// [JUSTIFICATION] Emblems replace the swatch on related wiki entries.
	leading?: React.ReactNode
	trailing?: React.ReactNode
}

export const EntityChip: React.FC<EntityChipProps> = ({
	name,
	color,
	onClick,
	striped,
	dimmed,
	emphasized,
	title,
	leading,
	trailing,
}) => {
	const content = (
		<>
			{leading ?? (
				<Swatch
					color={color}
					striped={striped}
					stripeBackground="transparent"
					className="shrink-0"
				/>
			)}
			<span className={emphasized ? "font-semibold" : undefined}>{name}</span>
			{trailing}
		</>
	)
	const className = `inline-flex items-center gap-1 align-baseline${dimmed ? " opacity-40" : ""}`
	if (!onClick) {
		return (
			<span className={className} title={title}>
				{content}
			</span>
		)
	}
	return (
		<InlineTextButton
			onClick={onClick}
			className={className}
			title={title}
			type="button"
		>
			{content}
		</InlineTextButton>
	)
}
