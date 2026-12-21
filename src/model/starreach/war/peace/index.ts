import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CLAIMS } from "@/model/starreach/claims"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { NOMAD_RECOVERY } from "@/model/starreach/nomads/recovery"
import { TABLES } from "@/model/starreach/tables"
import { WAR_EXHAUSTION } from "@/model/starreach/war/exhaustion"
import { WAR_GOALS } from "@/model/starreach/war/goals"
import type { AcceptRef, OfferRef, PeaceVerdict, SettleRef, StepRef } from "@/model/starreach/war/peace/types"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { WAR_TERMS } from "@/model/starreach/war/terms"
import type { PeaceOutcome, PeaceTerms } from "@/model/starreach/war/types"

const CONSTANTS = TABLES.war().constants[0]
const PERCENT = 100
const OFFER_NAMES: Record<PeaceTerms, string> = { "status-quo": "status-quo", demand: "demand-surrender", surrender: "surrender" }

function settle({ state, war, winner, how }: SettleRef): void {
	const tally = WAR_TERMS.apply({ state, war, winner })
	const outcome: PeaceOutcome = winner === null ? "status-quo" : `${winner}-won`
	state.wars.active = state.wars.active.filter((entry) => entry.id !== war.id)
	WAR_RECORDS.unlink({ state, war })
	const until = state.day + CONSTANTS.truceDays
	for (const attacker of WAR_RECORDS.members({ war, side: "attackers" })) {
		for (const defender of WAR_RECORDS.members({ war, side: "defenders" })) WAR_RECORDS.addTruce({ state, a: attacker, b: defender, until })
	}
	const winnerSide = winner ?? "attackers"
	NOMAD_RECOVERY.warEnded({ state, loser: WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(winnerSide) }), winner: WAR_RECORDS.leaderOf({ war, side: winnerSide }) }) // on_war_ended -> nomads.94
	state.wars.records.push({
		id: war.id,
		attacker: war.attacker,
		defender: war.defender,
		casusBelli: war.casusBelli,
		attackerGoal: war.attackerGoal,
		defenderGoal: war.defenderGoal,
		start: war.start,
		end: state.day,
		members: war.participants.map((entry) => ({ empire: entry.empire, side: entry.side })),
		battles: war.battles,
		samples: war.samples,
		outcome,
		how,
		...tally,
	})
}

function navyTerm({ state, war, side }: AcceptRef): number {
	const power = (members: number[]) => members.reduce((sum, empire) => sum + FLEET_POWER.ofEmpire({ state, empire }), 0)
	const ours = power(WAR_RECORDS.members({ war, side }))
	const theirs = power(WAR_RECORDS.members({ war, side: WAR_RECORDS.opposite(side) }))
	return (CONSTANTS.peaceRelativeNavyStrengthFactor * (theirs - ours)) / Math.max(1, ours + theirs)
}

function claimTerm({ state, war, side }: AcceptRef): number {
	const ours = WAR_RECORDS.members({ war, side })
	const theirs = WAR_RECORDS.members({ war, side: WAR_RECORDS.opposite(side) })
	let total = 0
	for (const empire of ours) {
		for (const claim of CLAIMS.against({ state, empire })) {
			if (!theirs.includes(claim.claimant)) continue
			total += CONSTANTS.peaceDefendingClaimSystemFactor
			if (state.starbases.bases.some((base) => base.system === claim.system && base.level > 0)) total += CONSTANTS.peaceDefendingClaimStarbaseFactor
			if (state.colonies.some((colony) => colony.system === claim.system && colony.empire === empire)) total += CONSTANTS.peaceDefendingClaimPlanetFactor
		}
	}
	return total
}

function acceptance({ state, war, side, terms }: AcceptRef): number {
	const leader = WAR_RECORDS.leaderOf({ war, side })
	const { units, occupation } = WAR_EXHAUSTION.parts({ state, war, empire: leader })
	let total = (CONSTANTS.peaceWarExhaustionFactor * units + CONSTANTS.peaceOccupationFactor * occupation) / PERCENT + navyTerm({ state, war, side, terms })
	if (terms === "demand") {
		const goal = WAR_GOALS.row({ goal: WAR_RECORDS.goalOf({ war, side: WAR_RECORDS.opposite(side) }) })
		return total + CONSTANTS.peaceDemandSurrenderFactor + goal.surrenderAcceptance + claimTerm({ state, war, side, terms })
	}
	total += CONSTANTS.peaceStatusQuoFactor
	if (WAR_EXHAUSTION.of({ state, war, empire: leader }) >= PERCENT * CONSTANTS.warExhaustionHighThreshold) total += CONSTANTS.peaceHighWeStatusQuoFactor
	if (WAR_RECORDS.participant({ war, empire: leader })!.staleCount >= CONSTANTS.staleWarTimer) total += CONSTANTS.peaceStaleWarStatusQuoFactor
	return total
}

function evaluate({ state, war, empire, terms }: OfferRef): PeaceVerdict {
	const side = WAR_RECORDS.sideOf({ war, empire })
	if (side === null) return { accepted: false, reason: "not-at-war" }
	if (WAR_RECORDS.leaderOf({ war, side }) !== empire) return { accepted: false, reason: "not-leader" }
	const other = WAR_RECORDS.opposite(side)
	if (ACTOR_ROSTER.refusesPeace({ state, a: war.attacker, b: war.defender })) return { accepted: false, reason: "refused" }
	const name = OFFER_NAMES[terms]
	if (!WAR_GOALS.allows({ goal: war.attackerGoal, offer: name }) || !WAR_GOALS.allows({ goal: war.defenderGoal, offer: name })) {
		return { accepted: false, reason: "forbidden-offer" }
	}
	if (terms === "surrender") return { accepted: true, winner: other }
	if (terms === "status-quo" && war.attackerGoal === "independence" && other === "defenders") return { accepted: false, reason: "refused" }
	if (acceptance({ state, war, side: other, terms }) < 0) return { accepted: false, reason: "refused" }
	return { accepted: true, winner: terms === "demand" ? side : null }
}

function offer(ref: OfferRef): void {
	const verdict = evaluate(ref)
	if (verdict.accepted) settle({ state: ref.state, war: ref.war, winner: verdict.winner, how: "agreed" })
}

function forced({ state }: StepRef): void {
	for (const war of [...state.wars.active]) {
		if (ACTOR_ROSTER.refusesPeace({ state, a: war.attacker, b: war.defender })) continue
		war.samples.push({ day: state.day, attackers: WAR_EXHAUSTION.ofSide({ state, war, side: "attackers" }), defenders: WAR_EXHAUSTION.ofSide({ state, war, side: "defenders" }) })
		const exhausted = WAR_EXHAUSTION.enforcedMonths(war, "attackers") >= CONSTANTS.enforceStatusQuoMonths || WAR_EXHAUSTION.enforcedMonths(war, "defenders") >= CONSTANTS.enforceStatusQuoMonths
		if (exhausted) settle({ state, war, winner: null, how: "forced" })
	}
}

export const WAR_PEACE = { settle, acceptance, evaluate, offer, forced }
