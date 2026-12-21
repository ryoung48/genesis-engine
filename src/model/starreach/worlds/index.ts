import { COLONY } from "@/model/starreach/colonies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import type { ModifierQuery, ModifierSet, ModifierSource } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { BodyRef, ChangeClassParams } from "@/model/starreach/worlds/types"
import { WORLD_DISTRICTS } from "@/model/starreach/worlds/districts"

const HABITABILITY_KEY = "habitability"
const CLASS_EFFECTS = new Map(
	TABLES.planetClasses().classes.map((row) => [row.id, TABLES.sumModifiers(row.modifiers.filter((entry) => entry.key !== HABITABILITY_KEY))]),
)

function reroll({ state, body }: BodyRef): void {
	DEPOSITS.rollInto({ contents: state.worlds, deposits: state.worlds.deposits, body, rng: STATE.rng({ state }) })
}

function clearBlockers({ state, body }: BodyRef): void {
	const deposits = state.worlds.deposits
	deposits.blockers[body] = []
	deposits.districtSlots[body] = DEPOSITS.slots({ size: state.worlds.bodies.size[body]!, blockers: [] })
}

function changeClass({ state, body, to, clearBlockers: clear, rerollDeposits }: ChangeClassParams): void {
	state.worlds.bodies.classId[body] = to
	if (rerollDeposits) reroll({ state, body })
	if (clear) clearBlockers({ state, body })
	const allowed = WORLD_DISTRICTS.allowed({ classId: to })
	for (const colony of state.colonies) {
		if (colony.body !== body) continue
		for (const district of COLONY.DISTRICT_TYPES) {
			if (!allowed.includes(district)) colony.districts[district] = 0
		}
	}
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	return colony ? (CLASS_EFFECTS.get(state.worlds.bodies.classId[colony.body]!) ?? {}) : {}
}

export const WORLDS = { changeClass, modifierSource: modifierSource satisfies ModifierSource }
