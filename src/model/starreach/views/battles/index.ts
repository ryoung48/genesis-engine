import { COMBAT } from "@/model/starreach/combat"
import { TABLES } from "@/model/starreach/tables"
import type { BattleKind, BattleMarks, BattleParams } from "@/model/starreach/views/battles/types"

const BATTLE_STRIDE = 2
const KIND_CODES: Record<BattleKind, number> = { space: 0, ground: 1, bombard: 2 }
const PLANET_HEALTH_MAX = TABLES.armies().constants[0].planetHealthMax

function marks({ state, surveyed }: BattleParams): BattleMarks {
	const found = new Map<string, [number, number]>()
	const add = (system: number, kind: BattleKind): void => {
		if (surveyed[system] === 1) found.set(`${system}:${kind}`, [system, KIND_CODES[kind]])
	}
	const fought = new Set(state.combat.fought)
	for (const fleet of state.fleets.fleets) if (fought.has(fleet.id)) add(fleet.system, "space")
	const present = new Map<number, Set<number>>()
	for (const army of state.armies.armies) {
		if (army.place !== "garrison" && army.place !== "landed") continue
		const sides = present.get(army.colony)
		if (sides === undefined) present.set(army.colony, new Set([army.empire]))
		else sides.add(army.empire)
	}
	for (const [colony, empires] of present) {
		const sides = [...empires]
		const clash = sides.some((a, index) => sides.slice(index + 1).some((b) => COMBAT.hostile({ state, a, b })))
		if (clash) add(state.colonies[colony]!.system, "ground")
	}
	for (const planet of state.armies.planets) {
		if (planet.quietDays === 0 && planet.health < PLANET_HEALTH_MAX) add(state.colonies[planet.colony]!.system, "bombard")
	}
	return { data: Int32Array.from([...found.values()].flat()) }
}

export const BATTLES = { BATTLE_STRIDE, marks }
