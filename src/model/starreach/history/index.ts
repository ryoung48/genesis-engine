import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { HISTORY_RECORDS } from "@/model/starreach/history/records"
import type { EmitParams, HistoryMeasure, HistoryRef, PactEnds, Series, SeriesParams } from "@/model/starreach/history/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { SCORE } from "@/model/starreach/score"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const DAYS_PER_YEAR = PROGRESSION.DAYS_PER_YEAR
const PACT_KINDS: ReadonlySet<string> = new Set(["nap", "defensive-pact", "research", "commercial", "migration", "embassy", "guarantee"])
const STOCK_MEASURES = ["energy", "minerals", "food", "consumer-goods", "alloys", "unity", "influence"] as const satisfies readonly HistoryMeasure[]

function emit({ state, kind, empire, other, ref, detail }: EmitParams): void {
	HISTORY_RECORDS.recordEvent({ history: state.history, event: { day: state.day, kind, empire, other, ref, detail } })
}

function pactKey(relation: { kind: string; from: number; to: number; day: number }): string {
	return `${relation.kind}:${relation.from}:${relation.to}:${relation.day}`
}

function watchColonies({ state }: HistoryRef): void {
	const { colonyOwner } = state.history.watch
	for (const colony of state.colonies) {
		const before = colonyOwner[colony.id]
		if (before === undefined) emit({ state, kind: "colony-founded", empire: colony.empire, other: -1, ref: colony.id, detail: "" })
		else if (before !== colony.empire) emit({ state, kind: "colony-taken", empire: colony.empire, other: before, ref: colony.id, detail: "" })
		colonyOwner[colony.id] = colony.empire
	}
}

function watchRulers({ state }: HistoryRef): void {
	const { ruler } = state.history.watch
	state.governments.forEach((government, empire) => {
		const before = ruler[empire]
		if (before !== undefined && before !== government.rulerId) emit({ state, kind: "ruler-changed", empire, other: -1, ref: government.rulerId, detail: government.authority })
		ruler[empire] = government.rulerId
	})
}

function watchFederations({ state }: HistoryRef): void {
	const { watch } = state.history
	const known = new Set(watch.federations.map((entry) => entry.id))
	const live = new Set(state.federations.list.map((federation) => federation.id))
	for (const federation of state.federations.list) {
		if (!known.has(federation.id)) emit({ state, kind: "federation-formed", empire: federation.president, other: -1, ref: federation.id, detail: federation.type })
	}
	for (const entry of watch.federations) {
		if (!live.has(entry.id)) emit({ state, kind: "federation-dissolved", empire: entry.president, other: -1, ref: entry.id, detail: "" })
	}
	watch.federations = state.federations.list.map((federation) => ({ id: federation.id, president: federation.president }))
}

function mirrorKey({ kind, from, to }: PactEnds): string {
	return `${kind}:${to}:${from}`
}

function watchPacts({ state }: HistoryRef): void {
	const { watch } = state.history
	const knownKeys = new Set(watch.pacts)
	const known = new Set(watch.pacts.map((key) => key.split(":").slice(0, 3).join(":")))
	const live = state.relations.relations.filter((relation) => PACT_KINDS.has(relation.kind))
	const liveKeys = new Set(live.map(pactKey))
	const announced = new Set<string>()
	for (const relation of live) {
		if (knownKeys.has(pactKey(relation))) continue
		const mirror = mirrorKey(relation)
		if (known.has(mirror) || announced.has(mirror)) continue
		announced.add(`${relation.kind}:${relation.from}:${relation.to}`)
		emit({ state, kind: "pact-formed", empire: relation.from, other: relation.to, ref: -1, detail: relation.kind })
	}
	const ended = new Set<string>()
	for (const key of watch.pacts) {
		if (liveKeys.has(key)) continue
		const [kind, from, to] = key.split(":")
		if (ended.has(mirrorKey({ kind: kind!, from: Number(from), to: Number(to) }))) continue
		ended.add(`${kind}:${from}:${to}`)
		emit({ state, kind: "pact-ended", empire: Number(from), other: Number(to), ref: -1, detail: kind! })
	}
	watch.pacts = [...liveKeys]
}

function watchStructures({ state }: HistoryRef): void {
	const { structures } = state.history.watch
	for (const site of state.megastructures.sites) {
		if (site.stage === "" || site.target !== "" || structures.includes(site.id)) continue
		structures.push(site.id)
		emit({ state, kind: "megastructure-built", empire: site.empire, other: -1, ref: site.id, detail: site.family })
	}
}

function watch({ state }: HistoryRef): void {
	watchColonies({ state })
	watchRulers({ state })
	watchFederations({ state })
	watchPacts({ state })
	watchStructures({ state })
}

function stabilityMeans({ state }: HistoryRef): number[] {
	const count = state.stockpiles.length
	const sums = new Array<number>(count).fill(0)
	const colonies = new Array<number>(count).fill(0)
	for (const colony of state.colonies) {
		sums[colony.empire]! += colony.stability.value
		colonies[colony.empire]!++
	}
	return sums.map((sum, empire) => (colonies[empire]! > 0 ? sum / colonies[empire]! : 0))
}

function sample({ state }: HistoryRef): void {
	const count = state.stockpiles.length
	const tallies = SCORE.tallies({ state })
	const empires = Array.from({ length: count }, (_, empire) => empire)
	const rows = {
		economy: empires.map((empire) => DIPLOMATIC_WEIGHT.economic({ state, empire })),
		tech: empires.map((empire) => DIPLOMATIC_WEIGHT.tech({ state, empire })),
		fleet: empires.map((empire) => DIPLOMATIC_WEIGHT.fleet({ state, empire })),
		pops: empires.map((empire) => DIPLOMATIC_WEIGHT.pops({ state, empire })),
		colonies: tallies.colonies,
		systems: tallies.systems,
		stability: stabilityMeans({ state }),
	} as Record<HistoryMeasure, number[]>
	for (const measure of STOCK_MEASURES) rows[measure] = state.stockpiles.map((stock) => stock.resources[measure])
	HISTORY_RECORDS.recordYear({ history: state.history, rows, yearCap: SCORE.HISTORY_YEARS })
}

function month({ state }: HistoryRef): void {
	watch({ state })
	if (state.day % DAYS_PER_YEAR === 0) sample({ state })
}

function series({ state, measure }: SeriesParams): Series {
	const rows = measure === "score" ? state.score.history : state.history.series[measure]
	const ids = state.stockpiles.map((_, empire) => empire).filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular")
	const samples = new Float64Array(rows.length * ids.length)
	rows.forEach((row, year) => ids.forEach((empire, column) => (samples[year * ids.length + column] = row[empire] ?? 0)))
	return { measure, firstYear: state.history.firstYear, years: rows.length, empires: ids.length, ids, samples }
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [watch],
}

export const HISTORY = { registration, month, series, sample }
