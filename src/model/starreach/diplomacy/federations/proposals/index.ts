import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COHESION } from "@/model/starreach/diplomacy/federations/cohesion"
import { LAWS } from "@/model/starreach/diplomacy/federations/laws"
import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import { FLEET_SHARE } from "@/model/starreach/diplomacy/federations/fleet/share"
import type { ProposalRef, ProposerRef, TallyRef, WeightRef } from "@/model/starreach/diplomacy/federations/proposals/types"
import { SUCCESSION } from "@/model/starreach/diplomacy/federations/succession"
import type { FederationResult } from "@/model/starreach/diplomacy/federations/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.federations().constants[0]
const HALF_PRICE_SETTING = "failed-vote-half-price"

function votingWeight({ state, federation, empire }: WeightRef): number {
	return LAW_RULES.votingEqual({ federation }) ? 1 : SUCCESSION.power({ state, empire, power: "diplomatic-weight" })
}

function passes({ state, federation, empire, law }: TallyRef): boolean {
	let yes = 0
	let total = 0
	for (const voter of federation.members) {
		const weight = votingWeight({ state, federation, empire: voter })
		total += weight
		if (voter === empire || LAWS.support({ state, federation, law, viewer: voter, proposer: empire }) >= CONSTANTS.federationLawSupportThreshold) yes += weight
	}
	return yes * 2 > total
}

function validate({ state, empire, law }: ProposalRef): FederationResult {
	const federation = FLEET_SHARE.of({ state, empire })
	if (federation === undefined) return { accepted: false, reason: "not-member" }
	const reason = LAWS.rejection({ state, federation, law, proposer: empire })
	return reason === null ? { accepted: true } : { accepted: false, reason }
}

function apply({ state, empire, law }: ProposalRef): void {
	const federation = FLEET_SHARE.of({ state, empire })!
	if (passes({ state, federation, empire, law })) {
		LAWS.enact({ state, federation, law })
		return
	}
	COHESION.add({ federation, amount: LAW_RULES.setting({ federation, name: HALF_PRICE_SETTING }) ? CONSTANTS.failedVoteHalfPrice : CONSTANTS.failedVote })
	federation.blocked[law] = state.day + CONSTANTS.federationVoteResubmitDelay
}

function allAi({ state, federation }: Pick<ProposerRef, "state" | "federation">): boolean {
	return federation.members.every((member) => ACTOR_ROSTER.runsAi({ state, empire: member }))
}

function bestLaw({ state, federation, empire }: ProposerRef): string | null {
	const factor = federation.president === empire && allAi({ state, federation }) ? CONSTANTS.federationAllAiLeaderWeightFactor : 1
	let best: string | null = null
	let top = CONSTANTS.federationProposeThreshold
	for (const law of LAWS.candidates({ state, federation, proposer: empire })) {
		const weight = LAWS.support({ state, federation, law, viewer: empire, proposer: empire }) * factor
		if (weight >= top) {
			best = law
			top = weight
		}
	}
	return best
}

export const FEDERATION_PROPOSALS = { votingWeight, validate, apply, bestLaw }
