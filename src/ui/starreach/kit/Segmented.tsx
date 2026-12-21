import { cx } from "@/ui/components/lib"
import { uiStarreach } from "@/ui/components/tokens"

// [JUSTIFICATION] optional: only the few options that are disabled or need a tooltip or accessible name set them.
interface SegmentedOption<T extends string> {
	value: T
	label: string
	disabled?: boolean
	title?: string
	ariaLabel?: string
}

// [JUSTIFICATION] optional: isActive overrides value matching only for the speed control, where pausing clears the active speed.
interface SegmentedProps<T extends string> {
	options: ReadonlyArray<SegmentedOption<T>>
	value: T
	onChange: (value: T) => void
	isActive?: (value: T) => boolean
}

export function Segmented<T extends string>({ options, value, onChange, isActive }: SegmentedProps<T>) {
	return (
		<div className={uiStarreach.segmented.track} role="group">
			{options.map((option) => {
				const active = isActive ? isActive(option.value) : option.value === value
				return (
					<button
						type="button"
						key={option.value}
						disabled={option.disabled}
						title={option.title}
						aria-label={option.ariaLabel}
						aria-pressed={active}
						onClick={() => onChange(option.value)}
						className={cx(uiStarreach.segmented.item, active ? uiStarreach.segmented.active : "")}
					>
						{option.label}
					</button>
				)
			})}
		</div>
	)
}
