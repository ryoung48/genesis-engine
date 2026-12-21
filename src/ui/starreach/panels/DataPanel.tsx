import { LeaderName } from "../reports/LeaderName"
import { phenotypeInfo } from "@/ui/starreach/reports/species"
import { HoverCard } from "@/ui/starreach/kit/HoverCard"
import React from "react"
import type { PanelRow, PanelView } from "@/model/starreach/panels/types"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { uiStarreach } from "@/ui/components/tokens"
import { Table } from "@/ui/starreach/kit/Table"
import { ReportIcon, phenotypeIcons } from "@/ui/starreach/reports/ReportIcon"
import { GovernmentItems } from "@/ui/starreach/reports/GovernmentItems"
import { ExplainValue } from "@/ui/starreach/panels/ExplainValue"
import type { ExplainSource } from "@/ui/starreach/types"
import { PanelTitle, SectionTitle } from "@/ui/starreach/kit/SectionTitle"

import type { PanelTableProps, ValueProps } from "./types"
type IndexedRow = { row: PanelRow; index: number }

interface DataPanelProps {
	view: PanelView | null
	source: ExplainSource
}

export function Value({ cell, source }: ValueProps) {
	if (cell.leaders?.length) return (
		<span className="inline-flex flex-wrap justify-end gap-x-3 gap-y-1.5 normal-case">
			{cell.leaders.map((leader) => <LeaderName key={leader.id} leader={leader} />)}
		</span>
	)
	const icon = cell.phenotype && phenotypeIcons[cell.phenotype]
	const info = phenotypeInfo(cell)
	if (icon && info) return (
		<HoverCard
			label={cell.text}
			hint="Click the species name to pin"
			heading={<strong className="text-sm text-white">{info.name}</strong>}
			trigger={(props) => (
				<button type="button" {...props} className="inline-flex cursor-help items-center gap-1.5 normal-case text-left hover:underline">
					<ReportIcon path={icon} color="text-teal-300" />
					{cell.text}
				</button>
			)}
		>
			{(card) => (
				<div className="flex min-w-0 flex-col gap-1 text-xs leading-snug">
					<span className="text-slate-400">Base monthly upkeep per {info.pops} pops</span>
					<strong>{info.upkeep}</strong>
					<span className="border-t border-slate-700 pt-1">{info.points} starting trait points · {info.picks} trait picks</span>
					{info.effects.map((effect) => <span key={effect}>{effect}</span>)}
					{(cell.items ?? []).length > 0 && <>
						<strong className="border-t border-slate-700 pt-1">Traits</strong>
						<div className="flex [&>span]:justify-start"><GovernmentItems items={cell.items!} beside={card} /></div>
					</>}
				</div>
			)}
		</HoverCard>
	)
	if (cell.items?.length) return <GovernmentItems items={cell.items} />
	return cell.explain === null ? (
		cell.text
	) : (
		<ExplainValue text={cell.text} request={cell.explain} source={source} />
	)
}

export function PanelTable({ section, source }: PanelTableProps) {
	return (
		<Table<IndexedRow>
			columns={section.columns.map((header, column) => ({
				id: String(column),
				align: [
					"Filled",
					"Slots",
					"Pops",
					"Habitability",
					"Days left",
					"Level",
				].includes(header)
					? "end"
					: "start",
				header,
				cell: ({ row }) => <Value cell={row.cells[column]!} source={source} />,
			}))}
			rows={section.rows.map((row, index) => ({ row, index }))}
			rowKey={({ index }) => index}
			empty="None"
		/>
	)
}

export const DataPanel: React.FC<DataPanelProps> = React.memo(
	({ view, source }) => {
		if (view === null) return <EmptyState message="Loading" />
		return (
			<div>
				<PanelTitle title={view.title} />
				{view.sections.length === 0 ? (
					<EmptyState message="Nothing to show" />
				) : null}
				{view.sections.map((section) => (
					<div key={section.heading} className={uiStarreach.dock.section}>
						<SectionTitle title={section.heading} />
						<PanelTable section={section} source={source} />
					</div>
				))}
			</div>
		)
	},
)
