import { MODIFIERS } from "@/model/starreach/modifiers"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { RelationKind } from "@/model/starreach/diplomacy/relations/types"
import type { HeldRelation, TrustChangeRef, TrustRef } from "@/model/starreach/diplomacy/relations/trust/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.diplomacy().constants[0]
const NOMAD_CONSTANTS = TABLES.nomads().constants[0]

const RATES: Partial<Record<RelationKind, HeldRelation>> = {
	nap: { kind: "nap", rate: CONSTANTS.monthlyTrustNonAggressionPact, cap: CONSTANTS.maxTrustNap },
	"defensive-pact": { kind: "defensive-pact", rate: CONSTANTS.monthlyTrustDefensivePact, cap: CONSTANTS.maxTrustDefensivePact },
	research: { kind: "research", rate: CONSTANTS.monthlyTrustResearchTreaty, cap: CONSTANTS.maxTrustMin },
	commercial: { kind: "commercial", rate: CONSTANTS.monthlyTrustCommercialPact, cap: CONSTANTS.maxTrustMin },
	migration: { kind: "migration", rate: CONSTANTS.monthlyTrustMigrationTreaty, cap: CONSTANTS.maxTrustMin },
	embassy: { kind: "embassy", rate: CONSTANTS.monthlyTrustEmbassy, cap: CONSTANTS.maxTrustMin },
	guarantee: { kind: "guarantee", rate: CONSTANTS.monthlyTrustGuarantee, cap: CONSTANTS.maxTrustMin },
	subject: { kind: "subject", rate: CONSTANTS.monthlyTrustSubject, cap: CONSTANTS.maxTrustMin },
	federation: { kind: "federation", rate: CONSTANTS.monthlyTrustFederation, cap: CONSTANTS.maxTrustDefensivePact },
	war: { kind: "war", rate: CONSTANTS.monthlyTrustAtWar, cap: CONSTANTS.maxTrustMin },
	rival: { kind: "rival", rate: CONSTANTS.monthlyTrustRival, cap: CONSTANTS.maxTrustMin },
	waystation: { kind: "waystation", rate: NOMAD_CONSTANTS.monthlyTrustWaystationPact, cap: CONSTANTS.maxTrustMin }, // M38 MONTHLY_TRUST_WAYSTATION_PACT, defines:2405
}

function of({ state, holder, target }: TrustRef): number {
	return state.relations.trust[RELATIONS.index({ state, holder, target })]!
}

function add({ state, holder, target, amount }: TrustChangeRef): void {
	const slot = RELATIONS.index({ state, holder, target })
	state.relations.trust[slot] = Math.min(CONSTANTS.maxTrust, Math.max(0, state.relations.trust[slot]! + amount))
}

function heldBetween({ state, holder, target }: TrustRef): HeldRelation[] {
	const found = new Map<RelationKind, HeldRelation>()
	for (const relation of state.relations.relations) {
		const touches = (relation.from === holder && relation.to === target) || (relation.from === target && relation.to === holder)
		const row = RATES[relation.kind]
		if (touches && row !== undefined) found.set(relation.kind, row)
	}
	return [...found.values()]
}

function step({ state, holder, target }: TrustRef): void {
	const held = heldBetween({ state, holder, target })
	if (held.length === 0) return add({ state, holder, target, amount: CONSTANTS.baseTrustChange })
	const delta = held.reduce((sum, relation) => sum + relation.rate, 0)
	const current = of({ state, holder, target })
	if (delta <= 0) return add({ state, holder, target, amount: delta })
	const cap = Math.max(...held.map((relation) => relation.cap)) + (MODIFIERS.of({ state, scope: { kind: "empire", empire: holder } })["trust-cap"] ?? 0)
	if (current >= cap) return
	add({ state, holder, target, amount: Math.min(delta, cap - current) })
}

function month({ state }: StepParams): void {
	const count = state.galaxy.homes.length
	for (let holder = 0; holder < count; holder++) {
		for (let target = 0; target < count; target++) {
			if (holder !== target && RELATIONS.hasContact({ state, a: holder, b: target })) step({ state, holder, target })
		}
	}
}

export const TRUST = { of, add, month }
