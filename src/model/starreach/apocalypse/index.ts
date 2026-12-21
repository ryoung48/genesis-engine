import { COLOSSUS_PROJECT } from "@/model/starreach/apocalypse/project"
import { DOOMSDAY } from "@/model/starreach/apocalypse/doomsday"
import { PLANET_ORDERS } from "@/model/starreach/apocalypse/orders"
import { TITAN_AURAS } from "@/model/starreach/apocalypse/auras"
import type { ColonyRef } from "@/model/starreach/colonies/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet, ModifierSource } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import type { ApocalypseParams, ApocalypseResult, StateRef } from "@/model/starreach/apocalypse/types"

const TABLE = TABLES.apocalypse()
const BODY_ROWS = new Map([...TABLE.modifiers, ...TABLE.doomsday].map((row) => [row.id, row.modifiers]))

function colonySource({ state, colony: id }: ColonyRef): ModifierSet {
	const colony = state.colonies[id]
	if (colony === undefined || state.apocalypse.bodyModifiers.length === 0) return {}
	const total: ModifierSet = {}
	for (const entry of state.apocalypse.bodyModifiers) {
		if (entry.body !== colony.body || entry.until <= state.day) continue
		for (const modifier of BODY_ROWS.get(entry.id) ?? []) total[modifier.key as keyof ModifierSet] = (total[modifier.key as keyof ModifierSet] ?? 0) + modifier.value
	}
	return total
}

function modifierSource(query: ModifierQuery): ModifierSet {
	if (query.scope.kind === "colony") return colonySource({ state: query.state, colony: query.scope.colony })
	if (query.scope.kind === "fleet") return TITAN_AURAS.fleetSource(query)
	return {}
}

function validate({ state, command }: ApocalypseParams): ApocalypseResult {
	if (command.kind === "destroy-planet") return PLANET_ORDERS.validate({ state, command })
	return COLOSSUS_PROJECT.validate({ state, command })
}

function apply({ state, command }: ApocalypseParams): void {
	if (command.kind === "destroy-planet") PLANET_ORDERS.apply({ state, command })
	else COLOSSUS_PROJECT.apply({ state, command })
}

function day({ state }: StateRef): void {
	PLANET_ORDERS.day({ state })
	TITAN_AURAS.clampShields({ state })
}

function month({ state }: StateRef): void {
	const before = state.apocalypse.bodyModifiers.length
	state.apocalypse.bodyModifiers = state.apocalypse.bodyModifiers.filter((entry) => entry.until > state.day)
	if (state.apocalypse.bodyModifiers.length !== before) MODIFIERS.invalidate()
	COLOSSUS_PROJECT.month({ state })
	DOOMSDAY.month({ state })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Apocalypse", source: modifierSource satisfies ModifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const APOCALYPSE = { validate, apply, day, registration }
