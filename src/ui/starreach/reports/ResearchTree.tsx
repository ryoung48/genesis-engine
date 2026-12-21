import React from "react"
import { RESEARCH } from "@/model/starreach/research"
import type { TechArea } from "@/model/starreach/tables/types"
import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { cx } from "@/ui/components/lib"
import { ActionButton } from "../kit/ActionButton"
import { ReportIcon } from "./ReportIcon"
import { CELLS } from "@/model/starreach/panels/cells"
import { researchNodes } from "./research"
import type { ResearchTreeProps, TechnologyButtonProps, TechnologyNode } from "./types"

const colors = { physics: "text-sky-300", society: "text-emerald-300", engineering: "text-amber-300" }

function TechnologyButton({ node, selected, onSelect }: TechnologyButtonProps) {
	const { name, area, status, tier, flags, progress, cost, effects, unlocks, requires } = node
	const lines = [...effects, ...unlocks]
	return (
		<FloatingTooltip content={
			<div className="flex w-64 max-w-[80vw] flex-col gap-1 text-xs leading-snug text-slate-700">
				<strong className="flex items-center gap-1.5 text-slate-900">
					<ReportIcon path={node.path} color="text-slate-700" />{name}
				</strong>
				<span className="capitalize">{area} · Tier {tier} · {node.category}</span>
				{flags.length > 0 && <b className="text-violet-700">{flags.join(" · ")}</b>}
				<span>{status} · {cost}</span>
				{progress && <span>{progress}</span>}
				{node.gate && <span>{node.gate}</span>}
				{requires.length > 0 && <span>Requires {requires.map(CELLS.techLabel).join(", ")}</span>}
				{lines.length > 0 && <b className="border-t border-slate-200 pt-1">Effects and unlocks</b>}
				{lines.slice(0, 5).map((line, i) => <span key={i}>{line}</span>)}
				{lines.length > 5 && <span>Select to see {lines.length - 5} more</span>}
				{node.next.length > 0 && <span>Leads to {node.next.slice(0, 3).map(CELLS.techLabel).join(", ")}{node.next.length > 3 ? "…" : ""}</span>}
			</div>
		}>
			<button type="button" aria-pressed={selected} onClick={() => onSelect(node.id)}
				onKeyDown={(event) => {
					if (event.key === "Escape" && event.currentTarget.hasAttribute("aria-describedby")) event.preventDefault()
				}}
				className={cx("flex h-full w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs leading-snug hover:border-sky-300 focus-visible:outline",
					selected ? "border-sky-300 bg-sky-950/50" : "border-slate-700/60 bg-slate-950/40",
					node.known ? colors[area] : "text-slate-400")}>
				<ReportIcon path={node.path} color="shrink-0" />
				<span>{name}<small className={cx("block text-[10px]", node.active && "font-semibold underline")}>{status}{progress && " · " + progress}</small></span>
			</button>
		</FloatingTooltip>
	)
}

export function ResearchTree({ snapshot }: ResearchTreeProps) {
	const nodes = React.useMemo(() => researchNodes(snapshot), [snapshot])
	const [area, setArea] = React.useState<TechArea>("physics")
	const [query, setQuery] = React.useState("")
	const [focus, setFocus] = React.useState("")
	const list = React.useRef<HTMLDivElement>(null)
	const all = Array.from(nodes.values())
	const search = query.trim().toLowerCase()
	const visible = all.filter((node) => search ? (node.name + " " + node.category + " " + node.id).toLowerCase().includes(search) : node.area === area)
	const current = visible.find((node) => node.id === focus) ?? visible.find((node) => node.active) ?? visible[0]
	const tiers = [...new Set(visible.map((node) => node.tier))]
	function select(id: string) {
		const node = nodes.get(id)!
		if (!visible.includes(node)) {
			setQuery("")
			setArea(node.area)
			list.current?.scrollTo(0, 0)
		}
		setFocus(id)
	}
	function card(node: TechnologyNode) {
		return <TechnologyButton key={node.id} node={node} selected={current?.id === node.id} onSelect={select} />
	}
	function link(id: string) {
		return card(nodes.get(id)!)
	}
	return (
		<div className="flex min-h-0 flex-1 flex-col gap-3 px-5 py-3">
			<div className="flex flex-wrap items-center gap-2">
				{RESEARCH.AREAS.map((field) => {
					const group = all.filter((node) => node.area === field)
					return <ActionButton key={field} aria-label={field + " research"} className="capitalize" selected={!search && field === area}
						onClick={() => { setQuery(""); setArea(field); setFocus(""); list.current?.scrollTo(0, 0) }}>
						<span className={colors[field]}>{field}</span> {group.filter((node) => node.known).length}/{group.length}
					</ActionButton>
				})}
				<input type="search" aria-label="Search all technologies" placeholder="Search all technologies"
					className="min-w-0 basis-full rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-100"
					value={query} onChange={(event) => { setQuery(event.target.value); setFocus(""); list.current?.scrollTo(0, 0) }} />
			</div>
			{!current ? <p className="text-slate-400">No matching technologies</p> : (
				<div className="grid min-h-0 flex-1 grid-rows-2 gap-3">
					<div className="min-h-0 overflow-y-auto pr-1" ref={list}>
						{tiers.map((tier) => {
							const group = visible.filter((node) => node.tier === tier)
							return (
								<section key={tier} className="mb-3">
									<h3>Tier {tier}<small>{group.filter((node) => node.known).length} / {group.length} researched</small></h3>
									<div className="grid gap-2 grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]">{group.map(card)}</div>
								</section>
							)
						})}
					</div>
					<section key={current.id} className="min-h-0 overflow-y-auto">
						<h3>Prerequisites <small>{current.requires.length}</small></h3>
						<div className="grid gap-1.5">{current.requires.length ? current.requires.map(link) : <span className="text-xs text-slate-400">No direct prerequisites</span>}</div>
						<div className="mx-auto h-5 w-px bg-slate-500" />
						<div className="grid gap-1.5 rounded-lg border border-slate-600 bg-slate-950/50 p-3 text-xs text-slate-300">
							<strong className={cx("flex items-center gap-2 text-sm", current.known ? colors[current.area] : "text-slate-400")}>
								<ReportIcon path={current.path} color="shrink-0" />{current.name}
							</strong>
							<span className="capitalize">{current.area} · {current.category} · Tier {current.tier}</span>
							<span>{current.status} · {current.cost}</span>
							{current.progress && <span>{current.progress}</span>}
							{current.gate && <span>{current.gate}</span>}
							{current.flags.length > 0 && <span>{current.flags.join(" · ")}</span>}
							{current.effects.map((line) => <span key={line}>{line}</span>)}
							{current.unlocks.length > 0 && <details open={current.unlocks.length < 6}>
								<summary className="cursor-pointer">Unlocks ({current.unlocks.length})</summary>
								{current.unlocks.map((line, i) => <p key={i} className="mt-1 capitalize">{line}</p>)}
							</details>}
						</div>
						<div className="mx-auto h-5 w-px bg-slate-500" />
						<h3>Leads to <small>{current.next.length}</small></h3>
						<div className="grid gap-1.5">{current.next.length ? current.next.map(link) : <span className="text-xs text-slate-400">No successor technologies</span>}</div>
					</section>
				</div>
			)}
		</div>
	)
}
