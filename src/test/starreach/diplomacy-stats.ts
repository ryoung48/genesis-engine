import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import type { RelationKind } from "@/model/starreach/diplomacy/relations/types"
import type { GameState } from "@/model/starreach/state/types"

export type DiplomacyMeans = {
	contactsPerEmpire: number
	meanOpinion: number
	minOpinion: number
	maxOpinion: number
	meanTrust: number
	rivalsPerEmpire: number
	pactsPerEmpire: number
	relationsPerEmpire: Record<string, number>
	envoysPerEmpire: number
	pactTradePerEmpire: number
	personalities: Record<string, number>
}

const KINDS: readonly RelationKind[] = ["nap", "defensive-pact", "research", "commercial", "migration", "embassy", "guarantee", "rival", "closed-borders"]
const PACTS: readonly RelationKind[] = ["nap", "defensive-pact", "research", "commercial", "migration"]

export function diplomacyMeans(state: GameState): DiplomacyMeans {
	const empires = state.galaxy.homes.length
	let contacts = 0
	let opinions = 0
	let trusts = 0
	let sum = 0
	let min = Number.POSITIVE_INFINITY
	let max = Number.NEGATIVE_INFINITY
	let trustSum = 0
	for (let holder = 0; holder < empires; holder++) {
		for (let target = 0; target < empires; target++) {
			if (holder === target || !RELATIONS.hasContact({ state, a: holder, b: target })) continue
			contacts += 1
			const opinion = OPINION.of({ state, holder, target })
			sum += opinion
			opinions += 1
			min = Math.min(min, opinion)
			max = Math.max(max, opinion)
			trustSum += TRUST.of({ state, holder, target })
			trusts += 1
		}
	}
	const relationsPerEmpire = Object.fromEntries(
		KINDS.map((kind) => [kind, state.relations.relations.filter((relation) => relation.kind === kind).length / empires]),
	)
	const pacts = state.relations.relations.filter((relation) => PACTS.includes(relation.kind)).length
	const personalities: Record<string, number> = {}
	for (const id of state.relations.personalities) personalities[id] = (personalities[id] ?? 0) + 1
	return {
		contactsPerEmpire: contacts / empires,
		meanOpinion: opinions === 0 ? 0 : sum / opinions,
		minOpinion: opinions === 0 ? 0 : min,
		maxOpinion: opinions === 0 ? 0 : max,
		meanTrust: trusts === 0 ? 0 : trustSum / trusts,
		rivalsPerEmpire: state.relations.relations.filter((relation) => relation.kind === "rival").length / empires,
		pactsPerEmpire: (pacts * 2) / empires,
		relationsPerEmpire,
		envoysPerEmpire: state.relations.envoys.length / empires,
		pactTradePerEmpire: state.stockpiles.reduce((total, stock) => total + stock.pactTradeIncome, 0) / empires,
		personalities,
	}
}
