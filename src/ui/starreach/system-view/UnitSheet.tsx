import { TEXT } from "@/model/shared/text"
import { CELLS } from "@/model/starreach/panels/cells"
import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { uiStarreach } from "@/ui/components/tokens"
import { modifier } from "@/ui/starreach/reports/traits"
import type { UnitSheetProps } from "./types"

export function UnitSheet({ card, condition, stats, sections }: UnitSheetProps) {
	const styles = uiStarreach.tooltip
	return (
		<>
			{condition.length + stats.length > 0 && (
				<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-y border-slate-700 py-2 [&_dd]:text-right [&_dt]:text-slate-400">
					{condition.map(({ layer, current, max }) => (
						<div className="contents" key={layer}>
							<dt>{layer === "shield" ? "Shields" : TEXT.capitalize(layer)}</dt>
							<dd className="whitespace-nowrap">
								<meter className="mr-2 w-12 align-middle" min={0} max={max} value={current} aria-label={layer} />
								{CELLS.number(current)} / {CELLS.number(max)}
							</dd>
						</div>
					))}
					{stats.map(({ label, value }) => (
						<div className="contents" key={label}>
							<dt>{label}</dt>
							<dd>{TEXT.capitalize(value)}</dd>
						</div>
					))}
				</dl>
			)}
			{sections.map(({ heading, parts }) => (
				<div className="flex flex-col gap-1.5" key={heading}>
					<strong>{heading}</strong>
					<div className="flex flex-wrap gap-1.5">
						{parts.map((part) => (
							<FloatingTooltip beside={card} key={part.id} content={
								<div className="flex w-56 max-w-[80vw] flex-col gap-0.5 text-xs text-slate-700">
									<strong className="capitalize">{part.name}</strong>
									<span>{TEXT.capitalize(part.slot)}{part.count > 1 && " · " + part.count + " fitted"}</span>
									{part.lines.map(({ label, value }) => (
										<div className={styles.line} key={label}>
											<span className={styles.source}>{label}</span>
											<span className={styles.value}>{value}</span>
										</div>
									))}
									{Object.entries(part.modifiers).map((entry) => <span key={entry[0]}>{modifier(entry).text}</span>)}
									{!part.lines.length && !Object.keys(part.modifiers).length && "No direct statistics"}
								</div>
							}>
								<button type="button" className="cursor-help rounded-md bg-slate-800 px-2 py-1 capitalize text-sky-200 hover:bg-slate-700">
									{part.count > 1 && part.count + " × "}{part.name}
								</button>
							</FloatingTooltip>
						))}
					</div>
				</div>
			))}
		</>
	)
}
