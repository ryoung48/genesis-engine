import { LEADERS } from "@/model/starreach/leaders"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExileParams, ReturnParams, TraitParams } from "@/model/starreach/shroud/leaders/types"
import { TABLES } from "@/model/starreach/tables"

const KNOWN_TRAITS: ReadonlySet<string> = new Set(TABLES.leaderTraits().traits.map((row) => row.id))

function exile({ state, empire, name, rng }: ExileParams): void {
	const roster = state.leaders[empire]!.roster
	const candidates = roster.filter((leader) => !leader.isRuler && !leader.isNode)
	if (candidates.length === 0) return
	const leader = rng.choice(candidates)
	leader.assignment = { kind: "none" }
	state.leaders[empire]!.roster = roster.filter((entry) => entry.id !== leader.id)
	state.shroud[empire]!.exiled[name] = { leader, since: state.day }
	LEADERS.refreshUpkeep({ state, empire })
	MODIFIERS.invalidate()
}

function restore({ state, empire, name, traits }: ReturnParams): void {
	const held = state.shroud[empire]!
	const exiled = held.exiled[name]
	if (exiled === undefined) return
	delete held.exiled[name]
	exiled.leader.birthDay += state.day - exiled.since
	for (const trait of traits) if (KNOWN_TRAITS.has(trait)) PROGRESSION.adopt({ leader: exiled.leader, trait })
	state.leaders[empire]!.roster.push(exiled.leader)
	LEADERS.refreshUpkeep({ state, empire })
	MODIFIERS.invalidate()
}

function addTrait({ state, empire, anyOf, trait }: TraitParams): void {
	if (!KNOWN_TRAITS.has(trait)) return
	for (const leader of state.leaders[empire]!.roster) {
		if (leader.traits.includes(trait) || !leader.traits.some((held) => anyOf.includes(held))) continue
		PROGRESSION.adopt({ leader, trait })
	}
	MODIFIERS.invalidate()
}

export const SHROUD_LEADERS = { exile, restore, addTrait }
