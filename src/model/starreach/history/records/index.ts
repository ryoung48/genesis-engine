import type { HistoryMeasure, HistoryState } from "@/model/starreach/history/types"
import type { RecordEventParams, RecordYearParams } from "@/model/starreach/history/records/types"

const MEASURES: readonly HistoryMeasure[] = [
	"economy",
	"tech",
	"fleet",
	"pops",
	"colonies",
	"systems",
	"stability",
	"energy",
	"minerals",
	"food",
	"consumer-goods",
	"alloys",
	"unity",
	"influence",
]

const EVENT_MAX = 20_000

function empty(): HistoryState {
	const series = {} as HistoryState["series"]
	for (const measure of MEASURES) series[measure] = []
	return { firstYear: 1, series, events: [], watch: { colonyOwner: [], ruler: [], federations: [], pacts: [], structures: [] } }
}

function recordEvent({ history, event }: RecordEventParams): void {
	history.events.push(event)
	if (history.events.length > EVENT_MAX) history.events.splice(0, history.events.length - EVENT_MAX)
}

function recordYear({ history, rows, yearCap }: RecordYearParams): void {
	for (const measure of MEASURES) history.series[measure].push(rows[measure]!)
	if (history.series.economy.length <= yearCap) return
	for (const measure of MEASURES) history.series[measure].shift()
	history.firstYear += 1
}

export const HISTORY_RECORDS = { MEASURES, EVENT_MAX, empty, recordEvent, recordYear }
