import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { EnvoyAssignRef, EnvoyEmpireRef, EnvoyRef, PullRef } from "@/model/starreach/diplomacy/relations/envoys/types"
import type { EnvoyMode } from "@/model/starreach/diplomacy/relations/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.diplomacy().constants[0]

function capacity({ state, empire }: EnvoyEmpireRef): number {
	const bonus = MODIFIERS.of({ state, scope: { kind: "empire", empire } }).envoys ?? 0
	return CONSTANTS.baseEnvoysRegularEmpire + Math.floor(bonus)
}

function used({ state, empire }: EnvoyEmpireRef): number {
	return state.relations.envoys.filter((assignment) => assignment.empire === empire).length + state.espionage.networks.filter((network) => network.empire === empire).length + (state.shroud[empire]?.envoys.length ?? 0)
}

function free({ state, empire }: EnvoyEmpireRef): number {
	return capacity({ state, empire }) - used({ state, empire })
}

function modeOf({ state, empire, target }: EnvoyRef): EnvoyMode | null {
	return state.relations.envoys.find((assignment) => assignment.empire === empire && assignment.target === target)?.mode ?? null
}

function assign({ state, empire, target, mode }: EnvoyAssignRef): void {
	recall({ state, empire, target })
	state.relations.envoys.push({ empire, target, mode })
}

function recall({ state, empire, target }: EnvoyRef): void {
	state.relations.envoys = state.relations.envoys.filter((assignment) => !(assignment.empire === empire && assignment.target === target))
}

function pull({ state, holder, target }: PullRef): void {
	const current = OPINION.valueOf({ state, holder, target, modifier: OPINION.ENVOY_MODIFIER })
	const step = Math.min(Math.abs(current), CONSTANTS.envoyRelationEffectDecay)
	OPINION.setRecord({ state, holder, target, modifier: OPINION.ENVOY_MODIFIER, value: current - Math.sign(current) * step })
}

function month({ state }: StepParams): void {
	const count = state.galaxy.homes.length
	const worked = new Set<number>()
	for (const { empire, target, mode } of state.relations.envoys) {
		const holder = target
		worked.add(RELATIONS.index({ state, holder, target: empire }))
		const current = OPINION.valueOf({ state, holder, target: empire, modifier: OPINION.ENVOY_MODIFIER })
		const embassy = RELATIONS.holds({ state, kind: "embassy", from: empire, to: target })
		const improve = Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["envoy-improve"] ?? 0))
		const gain = CONSTANTS.envoyImproveRelationBase * (embassy ? CONSTANTS.embassyImproveRelationMultiplier : 1) * improve
		const next = mode === "improve" ? Math.min(CONSTANTS.envoyImproveRelationMax, current + gain) : Math.max(CONSTANTS.envoyHarmRelationMin, current + CONSTANTS.envoyHarmRelationBase)
		OPINION.setRecord({ state, holder, target: empire, modifier: OPINION.ENVOY_MODIFIER, value: next })
	}
	for (let holder = 0; holder < count; holder++) {
		for (let target = 0; target < count; target++) {
			if (holder !== target && !worked.has(RELATIONS.index({ state, holder, target }))) pull({ state, holder, target })
		}
	}
}

export const ENVOYS = { capacity, used, free, modeOf, assign, recall, month }
