import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { ProvokeParams } from "@/model/starreach/actors/fauna/hostility/types"
import type { StateRef } from "@/model/starreach/actors/fauna/types"
import { COMBAT } from "@/model/starreach/combat"
import { TABLES } from "@/model/starreach/tables"

const PROVOCATION_DAYS = 360
const COUNTRIES = TABLES.fauna().countries

function hostileActor({ actor }: { actor: string }): boolean {
	return COUNTRIES.some((row) => row.actor === actor && row.hostile)
}

function targets({ state }: StateRef): number[] {
	const found: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		const kind = ACTOR_ROSTER.kindOf({ state, empire })
		if ((kind === "regular" || kind === "awakened") && !state.wars.eliminated.includes(empire)) found.push(empire)
	}
	return found
}

function provoke({ state, empire, actor }: ProvokeParams): void {
	const open = state.actors.fauna.provoked.find((entry) => entry.empire === empire && entry.actor === actor)
	if (open === undefined) state.actors.fauna.provoked.push({ empire, actor, until: state.day + PROVOCATION_DAYS })
	else open.until = state.day + PROVOCATION_DAYS
	COMBAT.setHostile({ state, a: empire, b: actor, hostile: true })
}

function sync({ state }: StateRef): void {
	const empires = targets({ state })
	const { provoked } = state.actors.fauna
	for (const entry of provoked.filter((item) => item.until <= state.day)) COMBAT.setHostile({ state, a: entry.empire, b: entry.actor, hostile: false })
	state.actors.fauna.provoked = provoked.filter((item) => item.until > state.day)
	for (const record of ACTOR_ROSTER.ofKind({ state, kind: "fauna" })) {
		if (state.wars.eliminated.includes(record.empire) || !hostileActor({ actor: record.type })) continue
		for (const empire of empires) COMBAT.setHostile({ state, a: record.empire, b: empire, hostile: true })
	}
}

export const FAUNA_HOSTILITY = { sync, provoke, hostileActor }
