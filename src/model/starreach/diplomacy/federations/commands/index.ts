import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { FEDERATION_FLEET } from "@/model/starreach/diplomacy/federations/fleet"
import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import { FEDERATION_PROPOSALS } from "@/model/starreach/diplomacy/federations/proposals"
import type { VoteRef } from "@/model/starreach/diplomacy/federations/commands/types"
import type { EmpireRef, Federation, FederationParams, FederationRejection, FederationResult, FormRef, InviteRef } from "@/model/starreach/diplomacy/federations/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ACCEPTANCE } from "@/model/starreach/diplomacy/relations/acceptance"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.federations()
const CONSTANTS = TABLE.constants[0]
const ok: FederationResult = { accepted: true }
const UNANIMOUS = "unanimous-vote"
const LEADER = "leader"

function reject(reason: FederationRejection): FederationResult {
	return { accepted: false, reason }
}

function isSubject({ state, empire }: EmpireRef): boolean {
	return RELATIONS.sources({ state, empire, kind: "subject" }).length > 0
}

function pairProblem({ state, empire, partner }: InviteRef): FederationRejection | null {
	if (state.stockpiles[empire] === undefined || state.stockpiles[partner] === undefined) return "invalid-empire"
	if (empire === partner) return "same-empire"
	if (isSubject({ state, empire }) || isSubject({ state, empire: partner })) return "is-subject"
	return null
}

function validateForm({ state, empire, partner, type }: FormRef): FederationResult {
	const problem = pairProblem({ state, empire, partner })
	if (problem !== null) return reject(problem)
	if (FEDERATIONS.of({ state, empire }) !== undefined || FEDERATIONS.of({ state, empire: partner }) !== undefined) return reject("in-federation")
	if (!RELATIONS.holds({ state, kind: "defensive-pact", from: empire, to: partner })) return reject("no-defensive-pact")
	if (!TABLE.types.some((row) => row.id === type)) return reject("unknown-federation-type")
	if (!FEDERATIONS.allowedTypes({ state, empire }).includes(type)) return reject("type-not-allowed")
	const { reason } = ACCEPTANCE.evaluate({ state, action: "federation", actor: empire, recipient: partner })
	return reason === null ? ok : reject(reason)
}

function memberVote({ state, partner, voter }: Pick<VoteRef, "state" | "partner"> & { voter: number }): FederationRejection | null {
	if (!RELATIONS.hasContact({ state, a: voter, b: partner })) return "no-contact"
	if (RELATIONS.atWar({ state, a: voter, b: partner })) return "at-war"
	const support = ACCEPTANCE.score({ state, action: "federation", actor: partner, recipient: voter, existing: false }) + CONSTANTS.federationAcceptanceMemberVote
	return support <= 0 ? "vote-failed" : null
}

function voteMode({ federation, action }: { federation: Federation; action: string }): string {
	return LAW_RULES.rule({ federation, key: `vote:${action}` }) ?? UNANIMOUS
}

function weight({ state, federation, empire }: Pick<VoteRef, "state" | "federation" | "empire">): number {
	return FEDERATION_PROPOSALS.votingWeight({ state, federation, empire })
}

function majority({ state, federation, yes }: { state: VoteRef["state"]; federation: Federation; yes: number[] }): boolean {
	const total = federation.members.reduce((sum, member) => sum + weight({ state, federation, empire: member }), 0)
	return yes.reduce((sum, member) => sum + weight({ state, federation, empire: member }), 0) * 2 > total
}

function memberVotes({ state, federation, empire, partner }: VoteRef): FederationRejection | null {
	const mode = voteMode({ federation, action: "invite" })
	if (mode === LEADER) return federation.president === empire ? null : "vote-failed"
	const voters = federation.members.filter((member) => member !== empire)
	if (mode === UNANIMOUS) {
		for (const voter of voters) {
			const rejection = memberVote({ state, partner, voter })
			if (rejection !== null) return rejection
		}
		return null
	}
	const yes = [empire, ...voters.filter((voter) => memberVote({ state, partner, voter }) === null)]
	return majority({ state, federation, yes }) ? null : "vote-failed"
}

function validateInvite({ state, empire, partner }: InviteRef): FederationResult {
	const federation = FEDERATIONS.of({ state, empire })
	if (federation === undefined) return reject("not-member")
	const problem = pairProblem({ state, empire, partner })
	if (problem !== null) return reject(problem)
	if (FEDERATIONS.of({ state, empire: partner }) !== undefined) return reject("in-federation")
	const { reason } = ACCEPTANCE.evaluate({ state, action: "federation", actor: empire, recipient: partner })
	if (reason !== null) return reject(reason)
	const voted = memberVotes({ state, federation, empire, partner })
	return voted === null ? ok : reject(voted)
}

function validateKick({ state, empire, partner }: InviteRef): FederationResult {
	const federation = FEDERATIONS.of({ state, empire })
	if (federation === undefined || !federation.members.includes(partner)) return reject("not-member")
	if (empire === partner) return reject("same-empire")
	if (federation.members.length < CONSTANTS.federationMinMembersToKick) return reject("too-few-members")
	if (voteMode({ federation, action: "kick" }) === LEADER) return federation.president === empire ? ok : reject("vote-failed")
	const voters = federation.members.filter((member) => member !== partner)
	const yes = voters.filter((member) => member === empire || OPINION.of({ state, holder: member, target: partner }) < 0)
	const total = voters.reduce((sum, member) => sum + weight({ state, federation, empire: member }), 0)
	return yes.reduce((sum, member) => sum + weight({ state, federation, empire: member }), 0) * 2 > total ? ok : reject("vote-failed")
}

function validate({ state, command }: FederationParams): FederationResult {
	switch (command.kind) {
		case "form-federation":
			return validateForm({ state, empire: command.empire, partner: command.partner, type: command.type })
		case "invite-to-federation":
			return validateInvite({ state, empire: command.empire, partner: command.partner })
		case "leave-federation":
			return FEDERATIONS.of({ state, empire: command.empire }) === undefined ? reject("not-member") : ok
		case "kick-from-federation":
			return validateKick({ state, empire: command.empire, partner: command.partner })
		case "propose-federation-law":
			return FEDERATION_PROPOSALS.validate({ state, empire: command.empire, law: command.law })
		case "build-federation-ship":
			return FEDERATION_FLEET.validate({ state, command })
	}
}

function apply({ state, command }: FederationParams): void {
	switch (command.kind) {
		case "form-federation":
			FEDERATIONS.create({ state, type: command.type, founder: command.empire, partner: command.partner })
			return
		case "invite-to-federation":
			FEDERATIONS.join({ state, federation: FEDERATIONS.of({ state, empire: command.empire })!, empire: command.partner })
			return
		case "leave-federation":
			FEDERATIONS.depart({ state, federation: FEDERATIONS.of({ state, empire: command.empire })!, empire: command.empire, how: "left" })
			return
		case "kick-from-federation":
			FEDERATIONS.depart({ state, federation: FEDERATIONS.of({ state, empire: command.empire })!, empire: command.partner, how: "kicked" })
			return
		case "propose-federation-law":
			FEDERATION_PROPOSALS.apply({ state, empire: command.empire, law: command.law })
			return
		case "build-federation-ship":
			FEDERATION_FLEET.apply({ state, command })
			return
	}
}

export const FEDERATION_COMMANDS = { validate, apply }
