import { useRef, useState } from "react"
import type { TectonicType } from "@/model/celestial/orbit-body/types"
import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { Popover } from "@/ui/components/composites/Popover"
import { cx } from "@/ui/components/lib"
import { ChevronIcon } from "@/ui/components/primitives/icons/ChevronIcon"
import { uiTokens } from "@/ui/components/tokens"
import {
	TECTONIC_TYPE_TEXT,
	TECTONIC_TYPES,
} from "@/ui/wiki/stats/orbit/tectonic-types"

interface TectonicTypeValueProps {
	tectonicType: TectonicType
	// [JUSTIFICATION] Only a generated main world's type can be changed.
	onChange?: (value: TectonicType) => void
}

export function TectonicTypeValue({
	tectonicType,
	onChange,
}: TectonicTypeValueProps) {
	const [open, setOpen] = useState(false)
	const nameRef = useRef<HTMLButtonElement>(null)
	const { label, description } = TECTONIC_TYPE_TEXT[tectonicType]
	const help = <span className={uiTokens.wiki.helpTooltip}>{description}</span>

	if (!onChange)
		return (
			<FloatingTooltip content={help}>
				<button
					type="button"
					className={cx(uiTokens.wiki.helpTerm, "whitespace-nowrap")}
				>
					{label}
				</button>
			</FloatingTooltip>
		)

	const closeToName = () => {
		setOpen(false)
		nameRef.current?.focus()
	}
	return (
		<span
			onKeyDown={(event) => {
				if (open && event.key === "Escape") closeToName()
			}}
		>
			<Popover
				open={open}
				onDismiss={() => setOpen(false)}
				panelClassName={uiTokens.wiki.choicePanel}
				trigger={
					<FloatingTooltip content={open ? null : help}>
						<button
							ref={nameRef}
							type="button"
							aria-expanded={open}
							aria-label={`Tectonic type: ${label}`}
							onClick={() => setOpen((current) => !current)}
							className={cx(uiTokens.wiki.jumpControl, "whitespace-nowrap")}
						>
							{label}
							<ChevronIcon className="size-3 shrink-0" />
						</button>
					</FloatingTooltip>
				}
			>
				<p className={uiTokens.wiki.choiceNote}>
					Changes the land the next time you generate this world.
				</p>
				<ul className={uiTokens.wiki.choiceList}>
					{TECTONIC_TYPES.map((type) => (
						<li key={type}>
							<button
								type="button"
								aria-pressed={type === tectonicType}
								onClick={() => {
									onChange(type)
									closeToName()
								}}
								className={cx(
									uiTokens.wiki.choice,
									type === tectonicType && uiTokens.wiki.choiceActive,
								)}
							>
								<span className={uiTokens.wiki.choiceLabel}>
									{TECTONIC_TYPE_TEXT[type].label}
								</span>
								<span className={uiTokens.wiki.choiceText}>
									{TECTONIC_TYPE_TEXT[type].description}
								</span>
							</button>
						</li>
					))}
				</ul>
			</Popover>
		</span>
	)
}
