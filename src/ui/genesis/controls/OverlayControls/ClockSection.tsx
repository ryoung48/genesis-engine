import React from "react"
import { LabeledSlider } from "@/ui/components/primitives/LabeledSlider"
import { SegmentedControl } from "@/ui/components/primitives/SegmentedControl"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import { uiTokens } from "@/ui/components/tokens"
import {
	CLOCK_DIAL_HOURS,
	clampClockDialHour,
	formatClockTimeDisplay,
	scaleClockDialHourToDayLength,
} from "@/ui/genesis/shared/clock"

const MONTH_LABELS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
]

export interface ClockSectionProps {
	clockCurrent: boolean
	setClockCurrent: (v: boolean) => void
	clockMonthMode: "annual" | "monthly"
	setClockMonthMode: (v: "annual" | "monthly") => void
	clockMonth: number
	setClockMonth: (v: number) => void
	clockDay: number
	setClockDay: (v: number) => void
	clockHour: number
	setClockHour: (v: number) => void
	clockUseMeridiem: boolean
	setClockUseMeridiem: (v: boolean) => void
	hoursPerDay: number
	tidallyLocked: boolean
	daysPerYear: number
	showDaylight?: boolean
	setShowDaylight?: (v: boolean) => void
}

export const ClockSection: React.FC<ClockSectionProps> = ({
	clockCurrent,
	setClockCurrent,
	clockMonthMode,
	setClockMonthMode,
	clockMonth,
	setClockMonth,
	clockDay,
	setClockDay,
	clockHour,
	setClockHour,
	clockUseMeridiem,
	setClockUseMeridiem,
	hoursPerDay,
	tidallyLocked,
	daysPerYear,
	showDaylight = false,
	setShowDaylight,
}) => {
	const clampedClockHour = clampClockDialHour(clockHour)
	const scaledClockHour = scaleClockDialHourToDayLength(clockHour, hoursPerDay)
	const daysPerMonth = Math.max(1, Math.round(daysPerYear / 12))
	const clampedClockDay = Math.max(0, Math.min(clockDay, daysPerMonth - 1))
	const clockModeValue: "current" | "annual" | "monthly" = clockCurrent
		? "current"
		: clockMonthMode === "monthly"
			? "monthly"
			: "annual"
	return (
		<div className="space-y-1.5">
			<SegmentedControl
				options={[
					{ value: "current" as const, label: "Current" },
					{ value: "annual" as const, label: "Annual" },
					{ value: "monthly" as const, label: "Monthly" },
				]}
				value={clockModeValue}
				onChange={(v) => {
					if (v === "current") {
						setClockCurrent(true)
						return
					}
					setClockCurrent(false)
					setClockMonthMode(v)
				}}
				tone="overlay"
				size="xs"
				fullWidth
			/>
			<div className="grid grid-cols-2 gap-2">
				<LabeledSlider
					label={`Month (${MONTH_LABELS[clockMonth] ?? clockMonth + 1})`}
					value={null}
					labelClassName={uiTokens.type.caption}
					sliderClassName={uiTokens.slider.panelInput}
					min={0}
					max={11}
					step={1}
					numericValue={clockMonth}
					onChange={setClockMonth}
					disabled={clockCurrent || clockMonthMode === "annual"}
				/>
				<LabeledSlider
					label={`Day (#${clampedClockDay + 1})`}
					value={null}
					labelClassName={uiTokens.type.caption}
					sliderClassName={uiTokens.slider.panelInput}
					min={0}
					max={daysPerMonth - 1}
					step={1}
					numericValue={clampedClockDay}
					onChange={setClockDay}
					disabled={clockCurrent || clockMonthMode === "annual"}
				/>
			</div>
			{!tidallyLocked && (
				<div className="space-y-1">
					<LabeledSlider
						label={`Reference rotation time (${formatClockTimeDisplay(
							scaledClockHour,
							hoursPerDay,
							clockUseMeridiem,
						)})`}
						value={null}
						labelClassName={uiTokens.type.caption}
						min={0}
						max={CLOCK_DIAL_HOURS}
						step={0.5}
						numericValue={clampedClockHour}
						onChange={setClockHour}
						sliderClassName={uiTokens.slider.panelInput}
					/>
					<ToggleRow
						label="AM / PM"
						checked={clockUseMeridiem}
						onChange={setClockUseMeridiem}
						className="mt-1.5"
					/>
				</div>
			)}
			{setShowDaylight && (
				<ToggleRow
					label="Daylight"
					checked={showDaylight}
					onChange={setShowDaylight}
					className="mt-1.5"
				/>
			)}
		</div>
	)
}
