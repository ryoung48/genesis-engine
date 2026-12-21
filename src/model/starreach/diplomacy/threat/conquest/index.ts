import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { THREAT } from "@/model/starreach/diplomacy/threat"
import type { ReceiverRef, SpreadRef, WorthRef } from "@/model/starreach/diplomacy/threat/conquest/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.diplomacy().constants[0]

function worth({ state, victim, systems }: WorthRef): number {
	const held = new Set(systems)
	let total = 0
	for (const colony of state.colonies) if (colony.empire === victim && held.has(colony.system)) total += CONSTANTS.threatPlanetMult
	for (const system of held) {
		const upgraded = state.starbases.bases.some((base) => base.empire === victim && base.system === system && base.level > 0)
		total += upgraded ? CONSTANTS.threatStarbaseMult : CONSTANTS.threatSystemMult
	}
	return total
}

function pactFactor({ state, receiver, source }: Omit<ReceiverRef, "victim">): number {
	const covered = RELATIONS.holds({ state, kind: "nap", from: receiver, to: source }) || RELATIONS.holds({ state, kind: "defensive-pact", from: receiver, to: source })
	return covered ? CONSTANTS.threatNapFactor : 1
}

function distanceFactor({ state, receiver, source }: Omit<ReceiverRef, "victim">): number {
	return 1 / (1 + CONSTANTS.threatDistanceFactor * RELATIONS.borderRange({ state, a: receiver, b: source }))
}

function opinionFactor({ state, receiver, victim }: Omit<ReceiverRef, "source">): number {
	const opinion = OPINION.of({ state, holder: receiver, target: victim })
	const factor = 1 + (opinion >= 0 ? CONSTANTS.threatPositiveOpinionFactor : CONSTANTS.threatNegativeOpinionFactor) * opinion
	return Math.min(CONSTANTS.threatOpinionMax, Math.max(CONSTANTS.threatOpinionMin, factor))
}

function observer({ state, receiver, victim, source }: ReceiverRef): boolean {
	return ACTOR_ROSTER.kindOf({ state, empire: receiver }) === "regular" && RELATIONS.hasContact({ state, a: receiver, b: source }) && RELATIONS.hasContact({ state, a: receiver, b: victim })
}

function spread({ state, victim, source, worth: base, multiplier }: SpreadRef): void {
	if (base <= 0 || victim === source) return
	const scaled = base * multiplier
	THREAT.add({ state, holder: victim, source, amount: scaled * PERSONALITY.of({ state, empire: victim }).threatModifier * CONSTANTS.threatOpinionMax })
	const others = PERSONALITY.of({ state, empire: victim }).threatOthersModifier
	for (let receiver = 0; receiver < state.galaxy.homes.length; receiver++) {
		if (receiver === victim || receiver === source || !observer({ state, receiver, victim, source })) continue
		const ref = { state, receiver, victim, source }
		const amount = scaled * PERSONALITY.of({ state, empire: receiver }).threatModifier * others * distanceFactor(ref) * pactFactor(ref) * opinionFactor(ref)
		THREAT.add({ state, holder: receiver, source, amount })
	}
}

export const THREAT_CONQUEST = { worth, spread }
