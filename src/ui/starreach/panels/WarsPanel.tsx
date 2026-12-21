import React from "react"
import { TEXT } from "@/model/shared/text"
import type { WarDetail, WarSummary } from "@/model/starreach/war/summary/types"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import { CELLS } from "@/model/starreach/panels/cells"
import { PanelTitle, SectionTitle } from "@/ui/starreach/kit/SectionTitle"
import { Table } from "@/ui/starreach/kit/Table"
import { TextLink } from "@/ui/starreach/kit/TextLink"

interface WarTableProps {
	map: MapSnapshot
	summaries: WarSummary[]
	onSelect: (war: number) => void
}

export const WarTable: React.FC<WarTableProps> = ({ map, summaries, onSelect }) => (
	<Table<WarSummary>
		columns={[
			{ id: "war", header: "War", cell: (row) => <TextLink onClick={() => onSelect(row.id)}>{FORMAT.warName({ map, war: row })}</TextLink> },
			{ id: "cb", header: "Casus belli", cell: (row) => TEXT.words(row.casusBelli) },
			{ id: "dates", header: "Dates", cell: (row) => `${FORMAT.day(row.start)} - ${row.end < 0 ? "ongoing" : FORMAT.day(row.end)}` },
			{ id: "outcome", header: "Outcome", cell: (row) => (row.end < 0 ? "ongoing" : `${TEXT.words(row.outcome)} (${TEXT.words(row.how)})`) },
			{ id: "battles", header: "Battles", cell: (row) => row.battles, align: "end" },
			{ id: "exhaustion", header: "Peak exhaustion", cell: (row) => CELLS.number(row.peakExhaustion), align: "end" },
		]}
		rows={summaries}
		rowKey={(row) => row.id}
		empty="No wars yet"
	/>
)

interface WarDetailViewProps {
	map: MapSnapshot
	detail: WarDetail
}

const WarDetailView: React.FC<WarDetailViewProps> = ({ map, detail }) => (
	<div className={uiStarreach.dock.section}>
		<SectionTitle title={FORMAT.warName({ map, war: detail })} />
		<Table<{ label: string; value: string }>
			columns={[
				{ id: "label", header: "", cell: (row) => row.label },
				{ id: "value", header: "", cell: (row) => row.value },
			]}
			rows={[
				{ label: "Goals", value: `${TEXT.words(detail.attackerGoal)} against ${TEXT.words(detail.defenderGoal)}` },
				{ label: "Result", value: `${TEXT.words(detail.outcome)} (${TEXT.words(detail.how)})` },
				{ label: "Systems transferred / returned", value: `${detail.systemsTransferred} / ${detail.systemsReturned}` },
				{ label: "Colonies transferred", value: String(detail.coloniesTransferred) },
				{ label: "Subjugated / released", value: `${detail.subjugated ? "yes" : "no"} / ${detail.released ? "yes" : "no"}` },
				{ label: "Sides", value: detail.members.map((member) => `${FORMAT.empireName({ map, empire: member.empire })} (${member.side})`).join(", ") },
			]}
			rowKey={(row) => row.label}
		/>
		<Table<WarDetail["battles"][number]>
			columns={[
				{ id: "day", header: "Battle day", cell: (row) => FORMAT.day(row.day) },
				{ id: "system", header: "System", cell: (row) => map.systemNames[row.system]! },
				{ id: "attackers", header: "Attackers lost", cell: (row) => row.attackersLost, align: "end" },
				{ id: "defenders", header: "Defenders lost", cell: (row) => row.defendersLost, align: "end" },
			]}
			rows={detail.battles}
			rowKey={(row) => `${row.day}-${row.system}`}
			empty="No battles"
		/>
		<Table<WarDetail["samples"][number]>
			columns={[
				{ id: "day", header: "Exhaustion on", cell: (row) => FORMAT.day(row.day) },
				{ id: "attackers", header: "Attackers", cell: (row) => CELLS.number(row.attackers), align: "end" },
				{ id: "defenders", header: "Defenders", cell: (row) => CELLS.number(row.defenders), align: "end" },
			]}
			rows={detail.samples.slice(-12)}
			rowKey={(row) => row.day}
			empty="No samples"
		/>
	</div>
)

interface WarsPanelProps {
	map: MapSnapshot
	summaries: WarSummary[] | null
	detail: WarDetail | null
	onSelect: (war: number) => void
}

export const WarsPanel: React.FC<WarsPanelProps> = React.memo(({ map, summaries, detail, onSelect }) => (
	<div>
		<PanelTitle title="Wars" />
		{summaries === null ? <EmptyState message="Loading" /> : <WarTable map={map} summaries={summaries} onSelect={onSelect} />}
		{detail === null ? null : <WarDetailView map={map} detail={detail} />}
	</div>
))
