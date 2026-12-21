import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_CLAIM_TARGETS } from "@/model/starreach/ai/claims/targets"
import { AI_EXPANSION } from "@/model/starreach/ai/expansion"
import type { TargetOption, TargetParams } from "@/model/starreach/ai/claims/types"
import { CLAIMS } from "@/model/starreach/claims"

const AI_CLAIMS_PER_WAR = 3

function options({ state, empire, target }: TargetParams): TargetOption[] {
	const colonized = new Set(state.colonies.map((colony) => colony.system))
	return AI_CLAIM_TARGETS.reachable({ state, empire, target })
		.filter((system) => !CLAIMS.has({ state, empire, system }))
		.map((system) => ({
			system,
			colonized: colonized.has(system),
			score: AI_EXPANSION.score({ state, empire, system }),
			cost: CLAIMS.cost({ state, empire, system }),
		}))
		.sort((a, b) => Number(b.colonized) - Number(a.colonized) || b.score - a.score || a.system - b.system)
}

function held({ state, empire, target }: TargetParams): number {
	return CLAIMS.held({ state, empire }).filter((claim) => claim.owner === target).length
}

function prepare({ state, empire, target }: TargetParams): void {
	if (held({ state, empire, target }) >= AI_CLAIMS_PER_WAR) return
	const best = options({ state, empire, target })[0]
	if (best === undefined || best.cost > state.stockpiles[empire]!.resources.influence || !AI_BUDGET.affords({ state, empire, category: "claims", cost: { influence: best.cost } })) return
	AI_BUDGET.apply({ state, category: "claims", command: { kind: "claim-system", empire, system: best.system } })
}

export const AI_CLAIMS = { AI_CLAIMS_PER_WAR, held, prepare }
