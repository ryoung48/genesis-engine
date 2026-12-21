import { CONDITIONS } from "@/model/starreach/conditions"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import type { AssignRef, BehaviourRef, PersonalityRef } from "@/model/starreach/diplomacy/relations/personality/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { PersonalityRow } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.diplomacy()
const FALLBACK = TABLE.fallbackPersonality[0]
const BY_ID = new Map<string, PersonalityRow>([FALLBACK, ...TABLE.personalities, ...TABLE.fallenPersonalities].map((row) => [row.id, row]))

function of({ state, empire }: PersonalityRef): PersonalityRow {
	return BY_ID.get(state.relations.personalities[empire]!) ?? FALLBACK
}

function has({ state, empire, behaviour }: BehaviourRef): boolean {
	return of({ state, empire }).behaviours.includes(behaviour)
}

function rollEmpire({ state, empire }: PersonalityRef): void {
	const rng = STATE.rng({ state })
	const context = EMPIRE_TYPES.context({
		species: state.species[empire]!,
		government: state.governments[empire]!,
		origin: state.empireTypes[empire]!.origin,
	})
	const options = TABLE.personalities
		.filter((row) => CONDITIONS.evaluate({ predicate: row.potential, context }))
		.map((row) => ({ v: row.id, w: CONDITIONS.weight({ weight: row.weight, context }) }))
	state.relations.personalities[empire] = rng.weightedChoice(options) ?? FALLBACK.id
}

function assign({ state, empire, id }: AssignRef): void {
	state.relations.personalities[empire] = id
}

function roll({ state }: StepParams): void {
	for (let empire = 0; empire < state.species.length; empire++) rollEmpire({ state, empire })
}

export const PERSONALITY = { of, has, assign, roll, rollEmpire }
