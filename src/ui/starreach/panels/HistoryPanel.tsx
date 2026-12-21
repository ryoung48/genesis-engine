import React, { useEffect, useMemo, useState } from "react"
import { CELLS } from "@/model/starreach/panels/cells"
import { HISTORY_RECORDS } from "@/model/starreach/history/records"
import type { HistoryMeasure } from "@/model/starreach/history/types"
import { HISTORY_MONTHLY } from "@/model/starreach/history/monthly"
import { TABLES } from "@/model/starreach/tables"
import type { MonthlySeries } from "@/model/starreach/history/monthly/types"
import type { Series } from "@/model/starreach/history/types"
import type { WarSummary } from "@/model/starreach/war/summary/types"
import type { MapSnapshot, StarreachRequest } from "@/model/starreach/worker-protocol/types"
import { SeriesLineChart } from "@/ui/bench/SeriesLineChart"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { uiStarreach } from "@/ui/components/tokens"
import { CHARTS } from "@/ui/starreach/charts"
import { FORMAT } from "@/ui/starreach/format"
import { WarTable } from "@/ui/starreach/panels/WarsPanel"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import { Segmented } from "@/ui/starreach/kit/Segmented"
import { PanelTitle, SectionTitle } from "@/ui/starreach/kit/SectionTitle"

type Measure = HistoryMeasure | "score"
type Mode = "yearly" | "monthly"

const MEASURES: readonly Measure[] = ["score", ...HISTORY_RECORDS.MEASURES]
const MODES = [
	{ value: "yearly", label: "Yearly" },
	{ value: "monthly", label: "Monthly" },
] as const
const DAYS_PER_YEAR = 360
const MAX_JUMP_YEAR = TABLES.score().constants[0].victoryYearDefault

interface HistoryPanelProps {
	map: MapSnapshot
	series: Series | null
	monthly: MonthlySeries | null
	wars: WarSummary[] | null
	keyframeDays: number[]
	monthKey: number
	canMonthly: boolean
	send: (request: StarreachRequest) => void
	onSelectWar: (war: number) => void
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
	map,
	series,
	monthly,
	wars,
	keyframeDays,
	monthKey,
	canMonthly,
	send,
	onSelectWar,
}) => {
	const [measure, setMeasure] = useState<Measure>("score")
	const [mode, setMode] = useState<Mode>("yearly")
	const [resource, setResource] = useState<string>(HISTORY_MONTHLY.TOP_BAR_RESOURCES[0]!)
	const [jumpYear, setJumpYear] = useState(0)
	const monthlyOn = mode === "monthly" && canMonthly

	useEffect(() => {
		send({ type: "history-request", measure })
		send({ type: "wars-request" })
	}, [send, measure, monthKey])

	useEffect(() => {
		send({ type: "set-chart-open", open: monthlyOn })
		if (monthlyOn) send({ type: "monthly-request" })
		return () => send({ type: "set-chart-open", open: false })
	}, [send, monthlyOn, monthKey])

	const chart = useMemo(() => {
		if (monthlyOn) return monthly === null ? null : CHARTS.monthly({ map, series: monthly, resource })
		return series === null || series.measure !== measure ? null : CHARTS.yearly({ map, series })
	}, [map, monthlyOn, monthly, series, measure, resource])

	return (
		<div>
			<PanelTitle title="History" />
			<div className={uiStarreach.dock.toolbar}>
				<Segmented options={MODES} value={mode} onChange={setMode} />
				{mode === "monthly" && !canMonthly ? <span className="text-[11px] text-slate-500">Monthly rows need an empire view</span> : null}
			</div>
			<div className={uiStarreach.dock.toolbar}>
				{(monthlyOn ? HISTORY_MONTHLY.TOP_BAR_RESOURCES : MEASURES).map((entry) => {
					const selected = monthlyOn ? entry === resource : entry === measure
					return (
						<ActionButton
							key={entry}
							selected={selected}
							onClick={() => (monthlyOn ? setResource(entry) : setMeasure(entry as Measure))}
						>
							{CELLS.resource(entry)}
						</ActionButton>
					)
				})}
			</div>
			<div className={uiStarreach.dock.chart}>
				{chart === null || chart.labels.length === 0 ? (
					<EmptyState message="No samples yet" />
				) : (
					<SeriesLineChart labels={chart.labels} series={chart.series} unit="count" />
				)}
			</div>
			<div className={uiStarreach.dock.section}>
				<SectionTitle title="Timeline" />
				<div className={uiStarreach.dock.rangeLabel}>
					<span>Jump to year</span>
					<span className="tabular-nums text-slate-200">{jumpYear}</span>
				</div>
				<input
					type="range"
					aria-label="Jump to year"
					className={uiStarreach.dock.range}
					min={0}
					max={MAX_JUMP_YEAR}
					step={1}
					value={jumpYear}
					onChange={(event) => setJumpYear(Number(event.target.value))}
				/>
				<div className={uiStarreach.dock.toolbar}>
					<ActionButton onClick={() => send({ type: "jump-to", day: jumpYear * DAYS_PER_YEAR })}>Jump</ActionButton>
					{keyframeDays.map((frame) => (
						<ActionButton key={frame} onClick={() => send({ type: "jump-to", day: frame })}>
							{FORMAT.day(frame).slice(0, 4)}
						</ActionButton>
					))}
				</div>
			</div>
			<div className={uiStarreach.dock.section}>
				<SectionTitle title="War summaries" />
				{wars === null ? <EmptyState message="Loading" /> : <WarTable map={map} summaries={wars} onSelect={onSelectWar} />}
			</div>
		</div>
	)
}
