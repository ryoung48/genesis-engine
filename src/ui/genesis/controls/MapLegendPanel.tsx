import React, { useState } from "react"
import { FloatingPanel } from "@/ui/components/composites/FloatingPanel"
import { PanelHeader } from "@/ui/components/composites/PanelHeader"
import { cx } from "@/ui/components/lib"
import { Swatch } from "@/ui/components/primitives/Swatch"
import { uiTokens } from "@/ui/components/tokens"
import type {
	LegendEntry,
	LegendScale,
	MapLegend,
} from "@/ui/genesis/shared/map-legend/types"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"

const FIRST_ENTRIES = 12
const MORE_ENTRIES = 50
/** A list only this much longer than the first page is shown whole. */
const FOLD_SLACK = 4

const ScaleBar: React.FC<{ scale: LegendScale }> = ({ scale }) => (
	<div className="flex gap-2">
		<div className="my-2 flex w-3 shrink-0 flex-col-reverse overflow-hidden rounded-sm">
			{scale.colors.map((color, index) => (
				<div
					key={index}
					className="min-h-0 flex-1"
					style={{ backgroundColor: rgbToCss(color) }}
				/>
			))}
		</div>
		<div
			className={cx("flex flex-col-reverse leading-4", uiTokens.type.valueSm)}
		>
			{scale.ticks.map((tick, index) => (
				<span key={index} className="h-4 whitespace-nowrap">
					{tick}
				</span>
			))}
		</div>
	</div>
)

const EntryList: React.FC<{ entries: LegendEntry[] }> = ({ entries }) => (
	<ul className="space-y-0.5">
		{entries.map(({ label, color, stripe, heading }, index) => (
			<React.Fragment key={`${label}-${index}`}>
				{heading && heading !== entries[index - 1]?.heading && (
					<li
						className={cx(
							"pt-1 first:pt-0",
							uiTokens.type.caption,
							uiTokens.text.inverseMuted,
						)}
					>
						{heading}
					</li>
				)}
				<li className="flex items-center gap-2">
					<Swatch
						color={rgbToCss(color)}
						striped={stripe !== undefined}
						stripeBackground={stripe ? rgbToCss(stripe) : undefined}
						size="lg"
						className="shrink-0"
					/>
					<span className="min-w-0 truncate text-[11px]" title={label}>
						{label}
					</span>
				</li>
			</React.Fragment>
		))}
	</ul>
)

export const MapLegendPanel: React.FC<{ legend: MapLegend }> = ({ legend }) => {
	const { title, scale, entries, others, note } = legend
	const [expanded, setExpanded] = useState(FIRST_ENTRIES)
	const grouped = entries.some(({ heading }) => heading !== undefined)
	const foldable = !grouped && entries.length > FIRST_ENTRIES + FOLD_SLACK
	const shown = foldable ? expanded : entries.length
	const hidden = Math.max(0, entries.length - shown)
	const moreClassName = cx(
		"cursor-pointer underline underline-offset-2 hover:text-white",
		uiTokens.type.caption,
		uiTokens.text.inverseMuted,
	)
	return (
		<div className="pointer-events-none absolute inset-0 z-10 [container-type:size]">
			<FloatingPanel
				padding="sm"
				role="region"
				aria-label="Map legend"
				className={cx(
					"absolute top-1/2 right-3 flex max-w-[calc(100cqw-1.5rem)] -translate-y-1/2 flex-col",
					grouped ? "max-h-[70cqh] w-64" : "max-h-[45cqh] w-52",
				)}
			>
				<PanelHeader
					title={title}
					tone="overlay"
					className="mb-1.5 shrink-0"
					action={
						foldable || grouped ? (
							<span
								className={cx(
									uiTokens.type.valueSm,
									uiTokens.text.inverseMuted,
								)}
							>
								{entries.length.toLocaleString()}
							</span>
						) : null
					}
				/>
				<div className="min-h-0 space-y-1.5 overflow-y-auto overscroll-contain">
					{scale && <ScaleBar scale={scale} />}
					{entries.length > 0 && (
						<EntryList entries={entries.slice(0, shown)} />
					)}
					{foldable && (
						<div className="flex gap-3">
							{hidden > 0 && (
								<button
									type="button"
									className={moreClassName}
									onClick={() => setExpanded(shown + MORE_ENTRIES)}
								>
									Show {Math.min(hidden, MORE_ENTRIES)} more
								</button>
							)}
							{shown > FIRST_ENTRIES && (
								<button
									type="button"
									className={moreClassName}
									onClick={() => setExpanded(FIRST_ENTRIES)}
								>
									Show fewer
								</button>
							)}
						</div>
					)}
				</div>
				{others.length > 0 && (
					<div
						className={cx(
							"mt-1.5 shrink-0",
							scale || entries.length > 0
								? `border-t pt-1.5 ${uiTokens.border.inverse}`
								: "",
						)}
					>
						<EntryList entries={others} />
					</div>
				)}
				{note && (
					<p
						className={cx(
							"mt-1.5 shrink-0",
							uiTokens.type.valueSm,
							uiTokens.text.inverseMuted,
						)}
					>
						{note}
					</p>
				)}
			</FloatingPanel>
		</div>
	)
}
