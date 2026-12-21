import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_DIPLOMACY } from "@/model/starreach/ai/diplomacy"
import type { EmpireParams, MemberParams, PartnerParams, TypeParams } from "@/model/starreach/ai/federations/types"
import { AI_MILITARY } from "@/model/starreach/ai/military"
import { COMMANDS } from "@/model/starreach/commands"
import type { CommandParams } from "@/model/starreach/commands/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { FEDERATION_FLEET } from "@/model/starreach/diplomacy/federations/fleet"
import { FEDERATION_PROPOSALS } from "@/model/starreach/diplomacy/federations/proposals"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ACCEPTANCE } from "@/model/starreach/diplomacy/relations/acceptance"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.federations()
const CONSTANTS = TABLE.constants[0]
const DIPLO_BREAK_THRESHOLD = TABLES.diplomacy().constants[0].diploBreakThreshold
const PACT_YEARS = 5
const PACT_DAYS = PACT_YEARS * PROGRESSION.DAYS_PER_YEAR
const WEIGHTS = new Map<string, Map<string, number>>(TABLE.types.map((row) => [row.id, new Map(row.weights.map((weight) => [weight.personality, weight.value]))]))

function tryCommand({ state, command }: CommandParams): boolean {
	if (!COMMANDS.validate({ state, command }).accepted) return false
	COMMANDS.apply({ state, command })
	return true
}

function willingness({ state, empire, type }: TypeParams): number {
	return WEIGHTS.get(type)?.get(PERSONALITY.of({ state, empire }).id) ?? 0
}

function chosenType({ state, empire }: EmpireParams): string | null {
	const ranked = FEDERATIONS.allowedTypes({ state, empire })
		.map((type) => ({ type, weight: willingness({ state, empire, type }) }))
		.filter((entry) => entry.weight > 0)
		.sort((a, b) => b.weight - a.weight)
	return ranked[0]?.type ?? null
}

function pactSeasoned({ state, empire, partner }: PartnerParams): boolean {
	const pact = RELATIONS.recordOf({ state, kind: "defensive-pact", from: empire, to: partner })
	return pact !== undefined && state.day - pact.day >= PACT_DAYS
}

function seek({ state, empire }: EmpireParams): void {
	const type = chosenType({ state, empire })
	if (type === null) return
	for (const partner of RELATIONS.partners({ state, empire, kind: "defensive-pact" })) {
		if (!pactSeasoned({ state, empire, partner }) || willingness({ state, empire: partner, type }) <= 0) continue
		if (tryCommand({ state, command: { kind: "form-federation", empire, partner, type } })) return
	}
}

function dissatisfied({ state, empire, federation }: MemberParams): boolean {
	const threshold = federation.members.length === CONSTANTS.minMembers ? CONSTANTS.federationDisbandThreshold : DIPLO_BREAK_THRESHOLD
	return federation.members.some(
		(other) => other !== empire && ACCEPTANCE.score({ state, action: "federation", actor: other, recipient: empire, existing: true }) < threshold,
	)
}

function recruit({ state, empire, federation }: MemberParams): void {
	if (federation.cohesion < CONSTANTS.inviteMinCohesion || willingness({ state, empire, type: federation.type }) <= 0) return
	for (const partner of AI_DIPLOMACY.liked({ state, empire })) {
		if (willingness({ state, empire: partner, type: federation.type }) <= 0) continue
		if (tryCommand({ state, command: { kind: "invite-to-federation", empire, partner } })) return
	}
}

function propose({ state, empire }: EmpireParams): void {
	const federation = FEDERATIONS.of({ state, empire })!
	const law = FEDERATION_PROPOSALS.bestLaw({ state, federation, empire })
	if (law !== null) tryCommand({ state, command: { kind: "propose-federation-law", empire, law } })
}

function buildShip({ state, empire }: EmpireParams): void {
	const federation = FEDERATIONS.of({ state, empire })!
	if (!FEDERATION_FLEET.mayBuild({ state, federation, empire }) || FEDERATION_FLEET.fleetSize({ state, federation }) + FEDERATION_FLEET.queuedSize({ state, federation }) >= FEDERATION_FLEET.capacity({ state, federation })) return
	const kind = AI_MILITARY.nextHull({ state, empire })
	if (kind === undefined) return
	const command = { kind: "build-federation-ship", empire, yard: SHIPYARDS.yardOf({ state, empire }), ship: kind } as const
	if (COMMANDS.validate({ state, command }).accepted) AI_BUDGET.apply({ state, category: "ships", command })
}

function act({ state, empire }: EmpireParams): void {
	const federation = FEDERATIONS.of({ state, empire })
	if (federation === undefined) return seek({ state, empire })
	if (dissatisfied({ state, empire, federation })) {
		COMMANDS.apply({ state, command: { kind: "leave-federation", empire } })
		return
	}
	if (federation.president === empire) recruit({ state, empire, federation })
	propose({ state, empire })
	buildShip({ state, empire })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		act({ state, empire })
	}
}

export const AI_FEDERATIONS = { step }
