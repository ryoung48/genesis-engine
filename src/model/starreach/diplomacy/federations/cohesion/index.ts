import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import type { AddCohesionRef, CohesionRef, EthicsCount } from "@/model/starreach/diplomacy/federations/cohesion/types"
import { GOVERNMENT } from "@/model/starreach/government"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.federations().constants[0]
const ETHIC_AXIS = new Map<string, string>(TABLES.ethics().ethics.map((row) => [row.id, row.axis]))
const ETHICS_PENALTY_KEY = "ethics-penalty"

function ethicsCount({ state, federation }: CohesionRef): EthicsCount {
	const held = new Set<string>()
	for (const member of federation.members) for (const id of state.governments[member]!.ethics) held.add(GOVERNMENT.baseEthic({ id }))
	const byAxis = new Map<string, number>()
	for (const id of held) {
		const axis = ETHIC_AXIS.get(id) ?? id
		byAxis.set(axis, (byAxis.get(axis) ?? 0) + 1)
	}
	return { unique: held.size, opposed: [...byAxis.values()].filter((count) => count > 1).length }
}

function ethicsTerm({ state, federation }: CohesionRef): number {
	const { unique, opposed } = ethicsCount({ state, federation })
	const raw = CONSTANTS.federationEthicsPenalty * Math.max(0, unique - CONSTANTS.federationBaseEthics) + CONSTANTS.federationOpposingEthicsPenalty * opposed
	return raw * (1 + FEDERATION_PERKS.federationValue({ federation, key: ETHICS_PENALTY_KEY }))
}

function envoyTerm({ state, federation }: CohesionRef): number {
	const improving = state.relations.envoys.filter(
		(assignment) => assignment.mode === "improve" && federation.members.includes(assignment.empire) && federation.members.includes(assignment.target),
	).length
	return improving * CONSTANTS.federationEnvoyBaseEffect
}

function growth({ state, federation }: CohesionRef): number {
	return (
		CONSTANTS.federationBaseCohesion +
		CONSTANTS.federationMembersPenalty * federation.members.length +
		LAW_RULES.cohesionGrowth({ federation }) +
		ethicsTerm({ state, federation }) +
		envoyTerm({ state, federation })
	)
}

function add({ federation, amount }: AddCohesionRef): void {
	const range = CONSTANTS.federationCohesionRange
	federation.cohesion = Math.min(range, Math.max(-range, federation.cohesion + amount))
}

function step({ state, federation }: CohesionRef): void {
	add({ federation, amount: growth({ state, federation }) })
	federation.experience = Math.min(FEDERATION_PERKS.maxExperience({ federation }), Math.max(0, federation.experience + federation.cohesion * CONSTANTS.federationCohesionToXp))
}

export const COHESION = { growth, add, step }
