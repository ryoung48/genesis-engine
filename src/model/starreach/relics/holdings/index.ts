import { MODIFIERS } from "@/model/starreach/modifiers"
import type { EmpireRef, MoveParams, RecordParams, RelicRef, StateRef } from "@/model/starreach/relics/holdings/types"
import { TABLES } from "@/model/starreach/tables"
import type { RelicRow } from "@/model/starreach/tables/types"

const ROWS = new Map(TABLES.relics().relics.map((row) => [row.id, row]))

function row({ id }: { id: string }): RelicRow | undefined {
	return ROWS.get(id)
}

function record({ state, kind, empire, other, relic }: RecordParams): void {
	state.relics.records.push({ day: state.day, kind, empire, other, relic })
}

function owned({ state }: StateRef): Set<string> {
	return new Set(state.relics.holdings.flatMap((holding) => holding.held.map((entry) => entry.relic)))
}

function holds({ state, empire, relic }: RelicRef): boolean {
	return state.relics.holdings[empire]?.held.some((entry) => entry.relic === relic) === true
}

function held({ state, empire }: EmpireRef): RelicRow[] {
	return (state.relics.holdings[empire]?.held ?? []).map((entry) => ROWS.get(entry.relic)!)
}

function give({ state, empire, relic }: RelicRef): boolean {
	const holding = state.relics.holdings[empire]
	if (holding === undefined || !ROWS.has(relic) || owned({ state }).has(relic)) return false
	holding.held.push({ relic, receivedDay: state.day })
	record({ state, kind: "found", empire, other: -1, relic })
	MODIFIERS.invalidate()
	return true
}

function drop({ state, empire, relic }: RelicRef): void { // M42b
	const holding = state.relics.holdings[empire]
	if (holding === undefined) return
	holding.held = holding.held.filter((entry) => entry.relic !== relic)
	if (holding.active?.relic === relic) holding.active = null
	MODIFIERS.invalidate()
}

function move({ state, relic, from, to }: MoveParams): void {
	const source = state.relics.holdings[from]
	const target = state.relics.holdings[to]
	if (source === undefined || target === undefined) return
	source.held = source.held.filter((entry) => entry.relic !== relic)
	if (source.active?.relic === relic) source.active = null
	target.held.push({ relic, receivedDay: state.day })
	record({ state, kind: "taken", empire: to, other: from, relic })
	MODIFIERS.invalidate()
}

export const RELIC_HOLDINGS = { row, owned, holds, held, give, drop, move, record }
