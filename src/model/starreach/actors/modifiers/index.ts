import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { ScaleParams } from "@/model/starreach/actors/modifiers/types"
import type { ModifierKey, ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"

const ROWS = new Map(TABLES.actors().modifiers.map((row) => [row.id, row.values]))
const FULL = 1
const DECADENCE_MAX = TABLES.actors().constants[0].decadenceMax

function scaled({ values, scale }: ScaleParams): ModifierSet {
	const set: ModifierSet = {}
	for (const { key, value } of values) set[key as ModifierKey] = (set[key as ModifierKey] ?? 0) + value * scale
	return set
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire") return {}
	const record = ACTOR_ROSTER.recordOf({ state, empire: scope.empire })
	if (record === undefined || (record.kind !== "fallen" && record.kind !== "awakened")) return {}
	const base = scaled({ values: ROWS.get("base") ?? [], scale: FULL })
	if (record.kind === "fallen") return base
	const decay = scaled({ values: ROWS.get("decadence") ?? [], scale: record.decadence / DECADENCE_MAX })
	for (const key of Object.keys(decay) as ModifierKey[]) base[key] = (base[key] ?? 0) + decay[key]!
	return base
}

export const ACTOR_MODIFIERS = { modifierSource }
