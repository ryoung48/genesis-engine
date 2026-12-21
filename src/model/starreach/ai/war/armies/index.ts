import type { EmpireParams } from "@/model/starreach/ai/war/armies/types"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { ARMIES } from "@/model/starreach/armies"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COLONY } from "@/model/starreach/colonies"

const MIN_ASSAULT_ARMIES = 10
const MAX_ASSAULT_ARMIES = 50
const ASSAULT_ARMIES_PER_POP = 0.001

function pops({ state, empire }: EmpireParams): number {
	let total = 0
	for (const colony of state.colonies) if (colony.empire === empire) total += COLONY.totalPops({ groups: colony.groups })
	return total
}

function wanted({ state, empire }: EmpireParams): number {
	return Math.min(MAX_ASSAULT_ARMIES, Math.max(MIN_ASSAULT_ARMIES, Math.floor(ASSAULT_ARMIES_PER_POP * pops({ state, empire }))))
}

function queued({ state, empire }: EmpireParams): number {
	return state.armies.recruits.filter((order) => order.empire === empire).length
}

function enough({ state, empire }: EmpireParams): boolean {
	return ROSTER.assaultCount({ state, empire }) >= wanted({ state, empire })
}

function recruit({ state, empire }: EmpireParams): void {
	const target = wanted({ state, empire })
	const colonies = state.colonies.filter((colony) => colony.empire === empire).sort((a, b) => COLONY.totalPops({ groups: b.groups }) - COLONY.totalPops({ groups: a.groups }) || a.id - b.id)
	let have = ROSTER.assaultCount({ state, empire }) + queued({ state, empire })
	for (const colony of colonies) {
		while (have < target) {
			const army = ROSTER.pick({ state, empire })
			if (army === undefined || !AI_BUDGET.affords({ state, empire, category: "armies", cost: { minerals: ARMIES.costOf({ state, empire, army }).minerals } })) break
			const command = { kind: "build-army", empire, colony: colony.id, army } as const
			if (!ARMIES.validate({ state, command }).accepted) break
			AI_BUDGET.apply({ state, command, category: "armies" })
			have += 1
		}
	}
}

export const AI_WAR_ARMIES = { MIN_ASSAULT_ARMIES, MAX_ASSAULT_ARMIES, ASSAULT_ARMIES_PER_POP, wanted, enough, recruit }
