import React from "react"
import { cx } from "@/ui/components/lib"
import { LabeledValueRow } from "@/ui/components/primitives/LabeledValueRow"
import { uiTokens } from "@/ui/components/tokens"

interface LabeledSliderProps {
	label: React.ReactNode
	value: React.ReactNode
	min: number
	max: number
	step?: number
	numericValue: number
	onChange: (value: number) => void
	disabled?: boolean
	className?: string
	// [JUSTIFICATION] Individual sliders can require a more compact label.
	labelClassName?: string
	sliderClassName?: string
	onPointerUp?: React.PointerEventHandler<HTMLInputElement>
	onKeyUp?: React.KeyboardEventHandler<HTMLInputElement>
	onBlur?: React.FocusEventHandler<HTMLInputElement>
	// [JUSTIFICATION] Panel sliders need a light surface treatment; overlay sliders use the default.
	tone?: "overlay" | "panel"
}

export const LabeledSlider: React.FC<LabeledSliderProps> = ({
	label,
	value,
	min,
	max,
	step,
	numericValue,
	onChange,
	disabled,
	className,
	labelClassName,
	sliderClassName,
	onPointerUp,
	onKeyUp,
	onBlur,
	tone = "overlay",
}) => (
	<div className={className}>
		<LabeledValueRow
			label={label}
			value={value}
			labelClassName={
				labelClassName ??
				(tone === "panel"
					? uiTokens.slider.panelLabel
					: "text-[11px] font-medium text-slate-300")
			}
			valueClassName={
				tone === "panel"
					? uiTokens.slider.panelValue
					: "font-mono text-[11px] text-slate-400"
			}
		/>
		<input
			type="range"
			aria-label={typeof label === "string" ? label : undefined}
			min={min}
			max={max}
			step={step}
			value={numericValue}
			disabled={disabled}
			onChange={(e) => onChange(Number(e.target.value))}
			onPointerUp={onPointerUp}
			onKeyUp={onKeyUp}
			onBlur={onBlur}
			className={cx(
				tone === "panel"
					? uiTokens.slider.panelInput
					: "w-full accent-slate-100 disabled:cursor-not-allowed",
				sliderClassName,
			)}
		/>
	</div>
)
