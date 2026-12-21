import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import type { ClanRef, StateRef } from "@/model/starreach/actors/marauders/clans/types"
import type { ClanState } from "@/model/starreach/actors/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.actors().constants[0]
const SLOTS = TABLES.actors().marauders.mercenaries.length

function dormant({ state }: StateRef): number[] {
	return ACTOR_ROSTER.ofKind({ state, kind: "marauder" }).map((record) => record.empire)
}

function of({ state, clan }: ClanRef): ClanState {
	let entry = state.actors.clans.find((row) => row.empire === clan)
	if (entry === undefined) {
		entry = { empire: clan, cooldownUntil: -1, slots: Array.from({ length: SLOTS }, () => ({ status: "none", until: -1 })) }
		state.actors.clans.push(entry)
	}
	return entry
}

function raiding({ state, clan }: ClanRef): boolean {
	return state.actors.raids.some((raid) => raid.clan === clan)
}

function resting({ state, clan }: ClanRef): boolean {
	return of({ state, clan }).cooldownUntil > state.day
}

function ready({ state, clan }: ClanRef): boolean {
	return !raiding({ state, clan }) && !resting({ state, clan })
}

function regulars({ state }: StateRef): number[] {
	const found: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.wars.eliminated.includes(empire)) found.push(empire)
	}
	return found
}

function contacts({ state, clan }: ClanRef): number[] {
	return regulars({ state }).filter((empire) => RELATIONS.hasContact({ state, a: clan, b: empire }))
}

function spread({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const chance = ACTOR_SCHEDULE.monthlyChance({ meanMonths: C.contactSpreadMonths })
	for (const clan of dormant({ state })) {
		if (rng.random() >= chance) continue
		const known = contacts({ state, clan })
		const options = regulars({ state }).filter((other) => !known.includes(other) && known.some((friend) => RELATIONS.hasContact({ state, a: friend, b: other })))
		if (options.length > 0) RELATIONS.meet({ state, a: clan, b: rng.choice(options) })
	}
}

export const CLANS = { dormant, of, resting, ready, regulars, spread }
