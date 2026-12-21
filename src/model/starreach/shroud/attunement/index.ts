import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { DeltaParams, EmpireRef, PatronRef, Position } from "@/model/starreach/shroud/attunement/types"
import { TABLES } from "@/model/starreach/tables"
import type { ShroudPatronRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.shroud()
const C = TABLE.constants[0]
const MAJOR = TABLE.patrons.filter((row) => row.category === "major")
const ROWS = new Map(TABLE.patrons.map((row) => [row.id, row]))
const MODIFIER_PREFIX = "attunement:"
const MULT_PREFIX = "attunement-mult:"
const RIGHT = "cradle"
const LEFT = "eater"
const UP = "instrument"
const DOWN = "composer"
const CENTRE = "whisperers"
const LOST = 0

function row({ patron }: { patron: string }): ShroudPatronRow | undefined {
	return ROWS.get(patron)
}

function ids(): string[] {
	return MAJOR.map((entry) => entry.id)
}

function refresh({ state, empire }: EmpireRef): void {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as ModifierSet & Record<string, number | undefined>
	const held = state.shroud[empire]!
	for (const patron of ids()) held.base[patron] = (mods[`${MODIFIER_PREFIX}${patron}` as never] ?? 0) * Math.max(0, 1 + (mods[`${MULT_PREFIX}${patron}` as never] ?? 0))
}

function raw({ state, empire, patron }: PatronRef): number {
	const held = state.shroud[empire]!
	return (held.base[patron] ?? 0) + (held.delta[patron] ?? 0)
}

function value({ state, empire, patron }: PatronRef): number {
	return patron === state.shroud[empire]!.replaced ? raw({ state, empire, patron: CENTRE }) : raw({ state, empire, patron })
}

function position({ state, empire }: EmpireRef): Position {
	const x = value({ state, empire, patron: RIGHT }) - value({ state, empire, patron: LEFT })
	const y = value({ state, empire, patron: UP }) - value({ state, empire, patron: DOWN })
	const radius = Math.hypot(x, y)
	const scale = radius > C.maxAttunement ? C.maxAttunement / radius : 1
	return { x: x * scale, y: y * scale }
}

function progress({ state, empire, patron }: PatronRef): number {
	const { replaced } = state.shroud[empire]!
	if (patron === replaced) return LOST
	const entry = ROWS.get(patron === CENTRE && replaced !== "" ? replaced : patron)
	if (entry === undefined) return 0
	const at = position({ state, empire })
	return Math.max(0, at.x * entry.x + at.y * entry.y)
}

function accords({ state, empire, patron }: PatronRef): number {
	const reached = progress({ state, empire, patron })
	return C.accordDistances.filter((distance) => reached >= distance * C.maxAttunement).length
}

function covenantReady({ state, empire, patron }: PatronRef): boolean {
	return progress({ state, empire, patron }) >= C.covenantDistance * C.maxAttunement
}

function add({ state, empire, patron, amount }: DeltaParams): void {
	const held = state.shroud[empire]!
	const target = patron === held.replaced ? CENTRE : patron
	held.delta[target] = (held.delta[target] ?? 0) + amount
}

function domain({ state, empire }: EmpireRef): string {
	const at = position({ state, empire })
	const radius = Math.hypot(at.x, at.y)
	if (radius < C.greatPatronRadius * C.maxAttunement) return CENTRE
	let best = ""
	let bestAlign = Number.NEGATIVE_INFINITY
	for (const entry of MAJOR) {
		const align = (at.x * entry.x + at.y * entry.y) / radius
		if (align > bestAlign) {
			best = entry.id
			bestAlign = align
		}
	}
	return best === state.shroud[empire]!.replaced ? CENTRE : best
}

function leader({ state, empire }: EmpireRef): string {
	return ids().reduce((best, patron) => (progress({ state, empire, patron }) > progress({ state, empire, patron: best }) ? patron : best), ids()[0]!)
}

export const SHROUD_ATTUNEMENT = { row, ids, refresh, value, position, progress, accords, covenantReady, add, domain, leader }
