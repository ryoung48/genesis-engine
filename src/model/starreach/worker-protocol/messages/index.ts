import { MODIFIERS } from "@/model/starreach/modifiers"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { EXPLAIN } from "@/model/starreach/explain"
import { FOG } from "@/model/starreach/fog"
import { HISTORY } from "@/model/starreach/history"
import { HISTORY_LOG } from "@/model/starreach/history/log"
import { OUTLINER } from "@/model/starreach/outliner"
import { PANELS } from "@/model/starreach/panels"
import { TICK } from "@/model/starreach/tick"
import { VIEWS } from "@/model/starreach/views"
import { BATTLES } from "@/model/starreach/views/battles"
import { TRAFFIC } from "@/model/starreach/views/traffic"
import { WAR_SUMMARY } from "@/model/starreach/war/summary"
import type { DeltaParams, EventLogMessageParams, ExplainMessageParams, HistoryMessageParams, PanelMessageParams, MonthlyParams, SnapshotParams, StateOnly, SummaryParams, SystemMessageParams, WarMessageParams } from "@/model/starreach/worker-protocol/messages/types"
import type { EmpireSummary, StarreachDelta, StarreachResponse, StarreachSnapshot } from "@/model/starreach/worker-protocol/types"

function snapshot({ state, view, speedIndex, paused, mapMode, keyframeDays }: SnapshotParams): StarreachSnapshot {
	return {
		seed: state.seed,
		day: state.day,
		date: TICK.dateOf({ day: state.day }),
		speedIndex,
		paused,
		view,
		mapView: VIEWS.of({ state, view, mode: mapMode }),
		badges: VIEWS.badges({ state, view }).data,
		systemOwner: FOG.owners({ state, view }),
		surveyed: FOG.surveyed({ state, view }),
		keyframeDays,
		identity: { names: state.galaxy.empireNames, colors: state.galaxy.empireColors, homes: state.galaxy.homes, listed: state.galaxy.empireNames.map((_, empire) => ACTOR_ROSTER.listed({ state, empire })), fleetNames: state.galaxy.empireNames.map((_, empire) => ACTOR_ROSTER.fleetName({ state, empire })) },
	}
}

function delta({ state, view, tracks }: DeltaParams): StarreachDelta {
	const surveyed = FOG.surveyed({ state, view })
	const result: StarreachDelta = { day: state.day, date: TICK.dateOf({ day: state.day }), battles: BATTLES.marks({ state, surveyed }).data }
	if (tracks) result.tracks = MODIFIERS.frozen(() => TRAFFIC.tracks({ state, view, surveyed })).data
	return result
}

function summary({ state, empire }: SummaryParams): EmpireSummary {
	const stock = state.stockpiles[empire]!
	return { empire, day: state.day, resources: { ...stock.resources }, net: { ...stock.net }, tradeProduced: stock.tradeProduced }
}

function monthly({ state, view }: MonthlyParams): StarreachResponse[] {
	if (view.kind !== "empire" || state.stockpiles[view.empire] === undefined) return []
	return [
		{ type: "outliner", outliner: OUTLINER.of({ state, empire: view.empire }) },
		{ type: "empire-summary", summary: summary({ state, empire: view.empire }) },
	]
}

function panel({ state, request }: PanelMessageParams): StarreachResponse {
	return { type: "panel", view: PANELS.of({ state, ...request }) }
}

function explain({ state, request }: ExplainMessageParams): StarreachResponse {
	return { type: "explain", answer: EXPLAIN.answer({ state, ...request }) }
}

function history({ state, measure }: HistoryMessageParams): StarreachResponse {
	return { type: "history", series: HISTORY.series({ state, measure }) }
}

function eventLog({ state, before, view }: EventLogMessageParams): StarreachResponse {
	const viewer=view?.kind==="empire"?view.empire:-1
	const entries=HISTORY_LOG.all({state}).filter(entry=>viewer<0 || entry.kind!=="event-chain" || entry.empire===viewer)
	const discoveryRows=HISTORY_LOG.discoveries({state}).filter(row=>viewer<0 || row.empire===viewer)
	return {type:"event-log",page:{...HISTORY_LOG.page({entries,before,limit:HISTORY_LOG.PAGE_SIZE}),discoveryRows,viewer}}
}

function score({ state }: StateOnly): StarreachResponse {
	return { type: "score", score: { victoryYears: state.score.victoryYears, winner: state.score.winner, latest: state.score.latest } }
}

function system({ state, view, system: target }: SystemMessageParams): StarreachResponse {
	return { type: "system", view: FOG.system({ state, view, system: target }) }
}

function wars({ state }: StateOnly): StarreachResponse {
	return { type: "wars", list: WAR_SUMMARY.list({ state }) }
}

function war({ state, id }: WarMessageParams): StarreachResponse {
	return { type: "war", war: id, detail: WAR_SUMMARY.detail({ state, war: id }) }
}

export const WORKER_MESSAGES = { snapshot, delta, monthly, panel, explain, history, eventLog, score, system, wars, war }
