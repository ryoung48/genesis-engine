import { GOVERNMENT } from "@/model/starreach/government"
import type { EmpireRef } from "@/model/starreach/politics/council/cohesion/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.council().constants[0]
const AXIS = new Map(TABLES.ethics().ethics.map((row) => [row.id, row.axis]))

function score({ state, empire }: EmpireRef): number {
	const points = GOVERNMENT.ethicPoints({ government: state.governments[empire]! })
	let total = 0
	for (const leader of state.leaders[empire]!.roster) {
		if (leader.council === "") continue
		const held = points[leader.ethic]
		if (held !== undefined) total += held > 1 ? CONSTANTS.councilCohesionScoreFanaticEthic : CONSTANTS.councilCohesionScoreEthic
		for (const [ethic, opposed] of Object.entries(points)) {
			if (ethic !== leader.ethic && AXIS.get(ethic) === AXIS.get(leader.ethic)) total -= opposed > 1 ? CONSTANTS.councilCohesionScoreFanaticEthic : CONSTANTS.councilCohesionScoreEthic
		}
	}
	return total
}

function seated({ state, empire }: EmpireRef): number {
	return state.leaders[empire]!.roster.filter((leader) => leader.council !== "").length
}

function target({ state, empire }: EmpireRef): number {
	const count = seated({ state, empire })
	if (count === 0) return 0
	return Math.min(1, Math.max(0, score({ state, empire }) / (count * CONSTANTS.councilCohesionScoreFanaticEthic)))
}

function month({ state, empire }: EmpireRef): void {
	const council = state.council[empire]!
	const step = Math.max(-CONSTANTS.councilCohesionTrendFactor, Math.min(CONSTANTS.councilCohesionTrendFactor, target({ state, empire }) - council.cohesion))
	council.cohesion += step
}

function fundMult({ state, empire }: EmpireRef): number {
	return CONSTANTS.councilCohesionEdictFundMaxMult * state.council[empire]!.cohesion
}

export const COUNCIL_COHESION = { month, fundMult, target }
