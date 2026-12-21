import { ATTITUDES } from "@/model/starreach/diplomacy/attitudes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { WAYSTATION_PACT } from "@/model/starreach/diplomacy/relations/waystation-pact"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { THREAT } from "@/model/starreach/diplomacy/threat"
import type { CountRef, Evaluation, GuaranteeRef, ProposalRef, ScoreRef, SharedRef } from "@/model/starreach/diplomacy/relations/acceptance/types"
import type { DiplomacyRejection, RelationKind } from "@/model/starreach/diplomacy/relations/types"
import { TABLES } from "@/model/starreach/tables"
import type { AcceptanceRow, PersonalityRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.diplomacy()
const CONSTANTS = TABLE.constants[0]
const ROWS = new Map<string, AcceptanceRow>(TABLE.actions.map((row) => [row.id, row]))
const MIN_TRUST_FOR_PACT = 10

const PERSONALITY_TERM: Record<string, (personality: PersonalityRow) => number> = {
	nap: (personality) => personality.napAcceptance,
	commercial: (personality) => personality.commercialPactAcceptance,
	research: (personality) => personality.researchAgreementAcceptance,
	"defensive-pact": (personality) => personality.defensivePactAcceptance,
	migration: (personality) => personality.migrationPactAcceptance,
	federation: (personality) => personality.federationAcceptance,
}

function rowOf(action: string): AcceptanceRow {
	const row = ROWS.get(action)
	if (row === undefined) throw new Error(`no acceptance row ${action}`)
	return row
}

function sharedRivals({ state, a, b }: SharedRef): number {
	const theirs = new Set(RELATIONS.rivalsOf({ state, empire: b }))
	return RELATIONS.rivalsOf({ state, empire: a }).filter((rival) => rival !== b && theirs.has(rival)).length
}

function sharedAllies({ state, a, b }: SharedRef): number {
	const theirs = new Set(RELATIONS.partners({ state, empire: b, kind: "defensive-pact" }))
	return RELATIONS.partners({ state, empire: a, kind: "defensive-pact" }).filter((ally) => ally !== b && theirs.has(ally)).length
}

function pactCount({ state, action, empire, other, existing }: CountRef): number {
	const kind = action as RelationKind
	return RELATIONS.partners({ state, empire, kind }).filter((partner) => !(existing && partner === other)).length
}

function score({ state, action, actor, recipient, existing }: ScoreRef): number {
	const row = rowOf(action)
	const opinion = OPINION.of({ state, holder: recipient, target: actor })
	const attitudeTerm = ATTITUDES.term({
		state,
		holder: recipient,
		target: actor,
		terms: { alliance: row.attitudeAlliance, coexist: row.attitudeCoexist, other: row.attitudeOther, attack: row.attitudeOther },
	})
	const ratio = (state.relations.strength[recipient]! + 1) / (state.relations.strength[actor]! + 1)
	const strength = Math.min(row.strengthMax, Math.max(0, row.strengthFactor * (ratio - 1)))
	const distance = RELATIONS.borderRange({ state, a: actor, b: recipient })
	const personality = PERSONALITY_TERM[action]?.(PERSONALITY.of({ state, empire: recipient })) ?? 0
	return (
		row.opinionFactor * opinion +
		TRUST.of({ state, holder: recipient, target: actor }) +
		attitudeTerm +
		row.perPact * pactCount({ state, action, empire: recipient, other: actor, existing }) +
		row.perSharedRival * sharedRivals({ state, a: actor, b: recipient }) +
		row.perSharedAlly * sharedAllies({ state, a: actor, b: recipient }) +
		row.perSharedThreat * THREAT.shared({ state, a: actor, b: recipient }) +
		row.threatMult * THREAT.of({ state, holder: recipient, source: actor }) +
		strength +
		row.distanceMult * distance +
		personality
	)
}

function heldAlready({ state, action, actor, recipient }: ProposalRef): boolean {
	return RELATIONS.holds({ state, kind: action, from: actor, to: recipient })
}

function guarantees({ state, empire }: GuaranteeRef): number {
	return RELATIONS.partners({ state, empire, kind: "guarantee" }).length
}

function gate({ state, action, actor, recipient }: ProposalRef): DiplomacyRejection | null {
	if (state.stockpiles[actor] === undefined || state.stockpiles[recipient] === undefined) return "invalid-empire"
	if (actor === recipient) return "same-empire"
	if (!RELATIONS.hasContact({ state, a: actor, b: recipient })) return "no-contact"
	if (RELATIONS.atWar({ state, a: actor, b: recipient })) return "at-war"
	if (RELATIONS.genocidal({ state, empire: actor }) || RELATIONS.genocidal({ state, empire: recipient })) return "genocidal"
	if (heldAlready({ state, action, actor, recipient })) return "already-held"
	if (action === "embassy") return null
	if (RELATIONS.rivalsOf({ state, empire: actor }).includes(recipient) || RELATIONS.rivalsOf({ state, empire: recipient }).includes(actor)) return "rival"
	const embassy = RELATIONS.holds({ state, kind: "embassy", from: actor, to: recipient })
	if (!embassy && ENVOYS.modeOf({ state, empire: actor, target: recipient }) !== "improve") return "no-embassy"
	const opinion = OPINION.of({ state, holder: recipient, target: actor })
	if (opinion <= CONSTANTS.opinionPoor && TRUST.of({ state, holder: recipient, target: actor }) < MIN_TRUST_FOR_PACT) return "opinion-too-low"
	if (action === "guarantee" && guarantees({ state, empire: actor }) >= CONSTANTS.maxGuarantees) return "guarantee-limit"
	return null
}

function evaluateWaystation({ state, actor, recipient }: ProposalRef): Evaluation { // M38
	if (!RELATIONS.hasContact({ state, a: actor, b: recipient })) return { reason: "no-contact", score: Number.NEGATIVE_INFINITY }
	const reason = WAYSTATION_PACT.gate({ state, actor, recipient })
	if (reason !== null) return { reason, score: Number.NEGATIVE_INFINITY }
	const result = WAYSTATION_PACT.score({ state, actor, recipient })
	return { reason: result > 0 ? null : "refused", score: result }
}

function evaluate(params: ProposalRef): Evaluation {
	if (params.action === "waystation") return evaluateWaystation(params)
	const reason = gate(params)
	if (reason !== null) return { reason, score: Number.NEGATIVE_INFINITY }
	const result = score({ ...params, existing: false })
	return { reason: result > 0 ? null : "refused", score: result }
}

export const ACCEPTANCE = { MIN_TRUST_FOR_PACT, score, gate, evaluate }
