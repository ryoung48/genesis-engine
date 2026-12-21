import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_WAR_TARGETS } from "@/model/starreach/ai/war/targets"
import type { EmpireParams, Offer, OfferParams, TargetParams, WeightedParams } from "@/model/starreach/ai/subjects/types"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { SUBJECT_AGREEMENTS } from "@/model/starreach/diplomacy/subjects/agreements"
import { SUBJECT_OFFERS } from "@/model/starreach/diplomacy/subjects/offers"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { SUBJECT_WEIGHTS } from "@/model/starreach/diplomacy/subjects/weights"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const MAX_SUBJECTS = 1
const OFFER_REACH_JUMPS = 3

function candidates({ state, empire }: EmpireParams): number[] {
	const found: number[] = []
	const ours = FLEET_POWER.ofEmpire({ state, empire })
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		const reach = RELATIONS.borderDistance({ state, a: empire, b: other })
		if (other === empire || reach < 0 || reach > OFFER_REACH_JUMPS || !RELATIONS.hasContact({ state, a: empire, b: other })) continue
		if (ours > 0 && ours >= AI_WAR_TARGETS.AI_WAR_POWER_RATIO * FLEET_POWER.ofEmpire({ state, empire: other })) found.push(other)
	}
	return found
}

function weighted({ state, empire, target, accepts }: WeightedParams): { preset: string; weight: number }[] {
	return SUBJECT_PRESETS.ids()
		.filter((preset) => accepts({ state, overlord: empire, target, preset }))
		.map((preset) => ({ preset, weight: SUBJECT_WEIGHTS.ofOverlord({ state, overlord: empire, subject: target, preset }) }))
		.filter((entry) => entry.weight > 0)
		.sort((a, b) => b.weight - a.weight || a.preset.localeCompare(b.preset))
}

function offered({ state, overlord, target, preset }: OfferParams): boolean {
	return SUBJECT_OFFERS.evaluate({ state, overlord, target, preset }).reason === null
}

function renegotiable({ state, overlord, target, preset }: OfferParams): boolean {
	return SUBJECT_AGREEMENTS.validate({ state, overlord, subject: target, preset }).accepted
}

function bestPreset({ state, empire, target }: TargetParams): string | null {
	return weighted({ state, empire, target, accepts: offered })[0]?.preset ?? null
}

function nextOffer({ state, empire }: EmpireParams): Offer | null {
	for (const target of candidates({ state, empire })) {
		const preset = bestPreset({ state, empire, target })
		if (preset !== null) return { target, preset }
	}
	return null
}

function act({ state, empire }: EmpireParams): void {
	if (!PERSONALITY.has({ state, empire, behaviour: "subjugator" })) return
	if (SUBJECT_RECORDS.of({ state, subject: empire }) !== undefined) return
	if (SUBJECT_RECORDS.ofOverlord({ state, overlord: empire }).length >= MAX_SUBJECTS) return
	const offer = nextOffer({ state, empire })
	if (offer !== null) COMMANDS.apply({ state, command: { kind: "offer-subjugation", empire, target: offer.target, preset: offer.preset } })
}

function renegotiate({ state, empire }: EmpireParams): void {
	for (const record of SUBJECT_RECORDS.ofOverlord({ state, overlord: empire })) {
		if (state.day < record.changed) continue
		const current = SUBJECT_WEIGHTS.ofOverlord({ state, overlord: empire, subject: record.subject, preset: record.preset })
		if (current <= 0) continue
		const best = weighted({ state, empire, target: record.subject, accepts: renegotiable })[0]
		if (best === undefined || best.weight <= current) continue
		COMMANDS.apply({ state, command: { kind: "renegotiate-subject", empire, target: record.subject, preset: best.preset } })
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		renegotiate({ state, empire })
		act({ state, empire })
	}
}

export const AI_SUBJECTS = { step }
