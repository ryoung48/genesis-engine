import { COHESION } from "@/model/starreach/diplomacy/federations/cohesion"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { LOYALTY } from "@/model/starreach/diplomacy/subjects/loyalty"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { SurgeParams } from "@/model/starreach/shroud/auras/surges/types"
import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.auras().constants[0]
const YEAR_DAYS = 360
const SURGE_RECENT = "souls_surge_recent"
const PERCENT = 100

function coloniesIn({ state, system, empire }: SurgeParams): Colony[] {
	return state.colonies.filter((colony) => colony.system === system && colony.empire === empire)
}

function ready({ state, colony }: { state: GameState; colony: Colony }): boolean {
	return colony.occupier < 0 && (state.auras.recent[colony.id] ?? -1) <= state.day
}

function desire({ state, empire, system }: SurgeParams): void {
	for (const colony of coloniesIn({ state, empire, system })) {
		if (colony.ascensionTier >= C.ascensionMax || !ready({ state, colony })) continue
		state.auras.recent[colony.id] = state.day + C.colonyFlagYears * YEAR_DAYS
		colony.ascensionTier += 1
	}
	MODIFIERS.invalidate()
}

function ownersInAuras({ state, empire }: { state: GameState; empire: number }): number[] {
	const found = new Set<number>()
	for (const [key, aura] of Object.entries(state.auras.systems)) {
		const holder = state.galaxy.systemOwner[Number(key)]!
		if (aura.owner === empire && holder >= 0 && holder !== empire) found.add(holder)
	}
	return [...found]
}

function favorKey({ from, to }: { from: number; to: number }): string {
	return `${from}>${to}`
}

function reachOut({ state, empire, other }: { state: GameState; empire: number; other: number }): void {
	TRUST.add({ state, holder: empire, target: other, amount: C.soulsTrust })
	const key = favorKey({ from: empire, to: other })
	if ((state.auras.favors[key] ?? 0) < C.soulsFavorCap) {
		const rng = EVENT_ROLLS.rng({ state, key: `aura-souls:${empire}:${other}:${state.day}` })
		if (rng.randint(1, PERCENT) <= TRUST.of({ state, holder: empire, target: other })) state.auras.favors[key] = (state.auras.favors[key] ?? 0) + C.soulsFavors
	}
	const subject = state.subjects.find((entry) => entry.overlord === empire && entry.subject === other)
	if (subject !== undefined) subject.loyalty = LOYALTY.clamp(subject.loyalty + C.soulsLoyalty)
	const federation = state.federations.list.find((entry) => entry.members.includes(empire) && entry.members.includes(other))
	if (federation !== undefined) COHESION.add({ federation, amount: C.soulsCohesion })
}

function souls({ state, empire }: SurgeParams): void {
	if (FLAGS.value({ state, empire, flag: SURGE_RECENT }) > 0) return
	state.shroud[empire]!.timed[SURGE_RECENT] = state.day + C.soulsYears * YEAR_DAYS
	FLAGS.raise({ state, empire, flag: SURGE_RECENT })
	for (const other of ownersInAuras({ state, empire })) reachOut({ state, empire, other })
	for (const colony of state.colonies) {
		if (colony.empire !== empire || state.auras.systems[colony.system]?.owner !== empire) continue
		state.auras.serenity[colony.id] = state.day + C.soulsYears * YEAR_DAYS
	}
	MODIFIERS.invalidate()
}

export const AURA_SURGES = { desire, souls }
