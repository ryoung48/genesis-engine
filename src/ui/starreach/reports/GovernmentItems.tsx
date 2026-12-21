import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { ReportIcon } from "./ReportIcon"
import { identity } from "./government"
import type { GovernmentItemsProps } from "./types"

const colors = {
	preference: "text-teal-300",
	trait: "text-sky-300",
	authority: "text-amber-300",
	ethic: "text-cyan-300",
	civic: "text-emerald-300",
	origin: "text-violet-300",
}

export function GovernmentItems({ items, beside }: GovernmentItemsProps) {
	return (
		<span className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-1 normal-case">
			{items.map((item) => {
				const info = identity(item)
				if (!info) return <span key={item.id}>{item.name}</span>
				const accent = info.negative ? "text-red-400" : info.fanatic ? "text-purple-400" : null
				const tooltipAccent = info.negative ? "text-red-700" : info.fanatic ? "text-purple-700" : "text-slate-900"
				return (
					<FloatingTooltip beside={beside} key={item.id} content={
						<div className="flex w-64 max-w-[80vw] flex-col gap-1 text-xs leading-snug text-slate-700">
							<div className="flex items-center gap-1.5 font-semibold text-slate-900">
								<ReportIcon path={info.path} color={tooltipAccent} />
								{item.name}
							</div>
							<p>{info.description}</p>
							<div className="border-t border-slate-200 pt-1 font-semibold">
								{item.kind === "preference" ? "Climate preference" : item.kind === "trait" ? "Species modifiers" : item.kind === "ethic" ? "Empire ethic modifiers" : "Empire modifiers"}
							</div>
							{info.effects.length === 0 && <span className="text-slate-500">{item.kind === "preference" ? "Special world preference" : item.kind === "trait" ? "No direct species modifiers" : "No direct empire modifiers"}</span>}
							{info.effects.map((effect) => <span key={effect}>{effect}</span>)}
							{info.start.length > 0 && <div className="border-t border-slate-200 pt-1 font-semibold">Starting effects</div>}
							{info.start.map((effect, i) => <span key={effect + i}>{effect}</span>)}
							{info.omitted.length > 0 && <div className="border-t border-slate-200 pt-1 font-semibold text-amber-800">Stellaris only (not simulated)</div>}
							{info.omitted.map((effect, i) => <span className="text-slate-500" key={effect + i}>{effect}</span>)}
						</div>
					}>
						<span
							tabIndex={0}
							onKeyDown={(event) => {
								if (event.key === "Escape" && event.currentTarget.hasAttribute("aria-describedby")) event.preventDefault()
							}}
							className="inline-flex cursor-help items-center gap-1 rounded-sm text-left hover:underline focus-visible:outline"
						>
							<ReportIcon path={info.path} color={accent ?? colors[item.kind]} />
							<span>{item.name}{info.cost && <sup className="ml-0.5 text-[0.75em] tabular-nums" aria-label={info.cost + " trait points"}>{info.cost}</sup>}</span>
						</span>
					</FloatingTooltip>
				)
			})}
		</span>
	)
}
