import type { SupportQuery } from "@/model/starreach/nomads/espionage-support/types"

const DAILY_PER_MULT = 0.2 // common/static_modifiers/25_static_modifiers_nomads.txt:669-672 nomad_espionage_support spy_network_daily_value_mult
const SKILL_PER_MULT = 0.5 // same block, espionage_operation_skill_add

function mult({ state, empire, target }: SupportQuery): number {
	let total = 0
	for (const support of state.actors.nomads.supports) if (support.empire === empire && support.target === target && support.until > state.day) total += support.mult
	return total
}

function daily({ state, empire, target }: SupportQuery): number {
	return 1 + DAILY_PER_MULT * mult({ state, empire, target })
}

function skill({ state, empire, target }: SupportQuery): number {
	return SKILL_PER_MULT * mult({ state, empire, target })
}

export const NOMAD_ESPIONAGE_SUPPORT = { daily, skill }
