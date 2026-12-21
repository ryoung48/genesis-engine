import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { AddThreatRef, EmpireThreatRef, SharedThreatRef, ThreatRef } from "@/model/starreach/diplomacy/threat/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.diplomacy().constants[0]

function of({ state, holder, source }: ThreatRef): number {
	return state.relations.threat[RELATIONS.index({ state, holder, target: source })]!
}

function add({ state, holder, source, amount }: AddThreatRef): void {
	if (holder === source) return
	const slot = RELATIONS.index({ state, holder, target: source })
	state.relations.threat[slot] = Math.max(0, state.relations.threat[slot]! + amount)
}

function highest({ state, empire }: EmpireThreatRef): number {
	const count = state.galaxy.homes.length
	let top = 0
	for (let source = 0; source < count; source++) top = Math.max(top, of({ state, holder: empire, source }))
	return top
}

function shared({ state, a, b }: SharedThreatRef): number {
	const count = state.galaxy.homes.length
	let common = 0
	for (let source = 0; source < count; source++) {
		if (source === a || source === b) continue
		common += Math.min(of({ state, holder: a, source }), of({ state, holder: b, source }))
	}
	const between = of({ state, holder: a, source: b }) + of({ state, holder: b, source: a })
	return Math.min(CONSTANTS.sharedThreatMax, Math.max(0, common - CONSTANTS.threatSharedThreatReduction * between))
}

function month({ state }: StepParams): void {
	const { threat } = state.relations
	for (let slot = 0; slot < threat.length; slot++) if (threat[slot]! > 0) threat[slot] = Math.max(0, threat[slot]! + CONSTANTS.threatDecay)
}

export const THREAT = { of, add, highest, shared, month }
