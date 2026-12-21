import { TICK } from "@/model/starreach/tick"
import React, { useEffect } from "react"
import { TEXT } from "@/model/shared/text"
import type { PanelId } from "@/model/starreach/panels/types"
import type {
	MapSnapshot,
	StarreachRequest,
	StarreachSnapshot,
} from "@/model/starreach/worker-protocol/types"
import { uiStarreach } from "@/ui/components/tokens"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import { Card } from "@/ui/starreach/kit/Card"
import { DataPanel } from "@/ui/starreach/panels/DataPanel"
import { ColonySidebar } from "@/ui/starreach/system-view/ColonySidebar"
import { EventLogPanel } from "@/ui/starreach/panels/EventLogPanel"
import { HistoryPanel } from "@/ui/starreach/panels/HistoryPanel"
import { ScorePanel } from "@/ui/starreach/panels/ScorePanel"
import { SystemPanel } from "@/ui/starreach/panels/SystemPanel"
import type { PanelQuery } from "@/ui/starreach/panels/types"
import { WarsPanel } from "@/ui/starreach/panels/WarsPanel"
import { Report } from "@/ui/starreach/reports/Report"
import type {
	DockId,
	ExplainSource,
	Observer,
	Replies,
} from "@/ui/starreach/types"

const GROUPS = {
	Government: ["empire", "politics", "traditions", "species", "tech"],
	Territory: ["system", "starbases", "market"],
	Military: ["fleets", "designs", "wars", "intel"],
	Relations: ["diplomacy", "community"],
	Records: ["score", "events", "history"],
} satisfies Record<string, DockId[]>

const DATA_PANELS: ReadonlySet<string> = new Set<PanelId>([
	"empire",
	"tech",
	"fleets",
	"diplomacy",
	"community",
	"market",
	"traditions",
	"politics",
	"species",
	"starbases",
	"designs",
	"intel",
])

interface DockProps {
	map: MapSnapshot
	snapshot: StarreachSnapshot
	observer: Observer
	replies: Replies
	source: ExplainSource
	send: (request: StarreachRequest) => void
}

function usePanel({
	panel: wanted,
	empire,
	subject,
	monthKey,
	send,
	replies,
}: PanelQuery) {
	useEffect(() => {
		if (wanted !== null)
			send({
				type: "panel-request",
				request: { panel: wanted, empire, subject },
			})
	}, [send, wanted, empire, subject, monthKey])
	const panel = replies.panel?.view
	return panel &&
		panel.panel === wanted &&
		panel.empire === empire &&
		panel.subject === subject
		? panel
		: null
}

function SystemColony({
	source,
	...query
}: Omit<PanelQuery, "panel"> & Pick<DockProps, "source">) {
	const view = usePanel({ ...query, panel: "colony" })
	return <ColonySidebar view={view} source={source} />
}

export const Dock: React.FC<DockProps> = ({
	map,
	snapshot,
	observer,
	replies,
	source,
	send,
}) => {
	const { dock, empire, subject } = observer
	const monthKey = snapshot.date.year * 12 + snapshot.date.month
	const fogKey = observer.fogged ? `empire-${observer.viewer}` : "all"
	const panelFresh = usePanel({
		panel: dock !== null && DATA_PANELS.has(dock) ? (dock as PanelId) : null,
		empire,
		subject,
		monthKey,
		send,
		replies,
	})
	useEffect(() => {
		if (dock === "wars") {
			send({ type: "wars-request" })
			if (subject >= 0) send({ type: "war-request", war: subject })
		}
		if (dock === "score") send({ type: "score-request" })
	}, [send, dock, empire, subject, monthKey])

	if (dock === "system" && observer.system >= 0)
		return (
			<SystemPanel
				key={observer.system + ":" + observer.colony}
				colony={observer.colony}
				onClose={observer.closeDock}
				map={map}
				system={observer.system}
				view={replies.system?.view ?? null}
				dayMs={snapshot.paused ? 0 : 1000 / TICK.SPEEDS_DAYS_PER_SECOND[snapshot.speedIndex]}
				dayKey={snapshot.day}
				fogKey={fogKey}
				send={send}
				renderColony={(colony) => (
					<SystemColony
						source={source}
						subject={colony}
						monthKey={monthKey}
						empire={empire}
						send={send}
						replies={replies}
					/>
				)}
			/>
		)
	if (dock === "empire" && panelFresh?.sections.length)
		return (
			<Report
				key={dock + "-" + empire + "-" + subject}
				view={panelFresh}
				source={source}
				map={map}
				observer={observer}
			/>
		)
	const war = replies.war
	return (
		<Card
			title={dock === null ? "Observer" : TEXT.words(dock)}
			className={
				dock === null ? uiStarreach.dock.panelIdle : uiStarreach.dock.panel
			}
		>
			<div className={uiStarreach.dock.bar}>
				<ActionButton onClick={observer.goHome}>Home system</ActionButton>
				{dock === null && (
					<ActionButton onClick={() => observer.openDock("events")}>
						Events
					</ActionButton>
				)}
				{dock === null && (
					<ActionButton onClick={() => observer.openDock("score")}>
						Score
					</ActionButton>
				)}
				{dock === null ? null : (
					<ActionButton
						variant="ghost"
						className="ml-auto"
						onClick={observer.closeDock}
					>
						Close (Esc)
					</ActionButton>
				)}
			</div>
			<select
				className="sr-picker"
				aria-label="Observer panel"
				value={dock ?? ""}
				onChange={(event) =>
					event.target.value === "system" && observer.system < 0
						? observer.goHome()
						: observer.openDock(event.target.value as DockId)
				}
			>
				<option value="" disabled>
					Browse panels…
				</option>
				{Object.entries(GROUPS).map(([label, ids]) => (
					<optgroup label={label} key={label}>
						{ids.map((id) => (
							<option key={id} value={id}>
								{TEXT.words(id)}
							</option>
						))}
					</optgroup>
				))}
			</select>
			{dock === null ? null : (
				<div className={uiStarreach.dock.body}>
					{DATA_PANELS.has(dock) ? (
						<DataPanel view={panelFresh} source={source} />
					) : null}
					{dock === "wars" ? (
						<WarsPanel
							map={map}
							summaries={replies.wars?.list.summaries ?? null}
							detail={
								war !== undefined && war.war === subject ? war.detail : null
							}
							onSelect={observer.selectWar}
						/>
					) : null}
					{dock === "score" ? (
						<ScorePanel map={map} score={replies.score?.score ?? null} />
					) : null}
					{dock === "events" ? (
						<EventLogPanel
							key={fogKey}
							viewer={snapshot.view.kind==="empire"?snapshot.view.empire:-1}
							map={map}
							page={replies["event-log"]?.page ?? null}
							day={snapshot.day}
							send={send}
						/>
					) : null}
					{dock === "history" ? (
						<HistoryPanel
							map={map}
							series={replies.history?.series ?? null}
							monthly={replies["monthly-series"]?.series ?? null}
							wars={replies.wars?.list.summaries ?? null}
							keyframeDays={snapshot.keyframeDays}
							monthKey={monthKey}
							canMonthly={snapshot.view.kind === "empire"}
							send={send}
							onSelectWar={observer.selectWar}
						/>
					) : null}
				</div>
			)}
		</Card>
	)
}
