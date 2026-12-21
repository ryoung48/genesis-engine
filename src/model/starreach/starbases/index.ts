import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense"
import { STARBASE_EFFECTS } from "@/model/starreach/starbases/effects"
import { STARBASE_INCOME } from "@/model/starreach/starbases/income"
import { STARBASE_ORDERS } from "@/model/starreach/starbases/orders"
import { STARBASE_RINGS } from "@/model/starreach/starbases/rings" // M33
import type { DayParams, StarbaseParams, StarbaseResult } from "@/model/starreach/starbases/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

function validate(params: StarbaseParams): StarbaseResult {
	return STARBASE_ORDERS.validate(params)
}

function apply(params: StarbaseParams): void {
	STARBASE_ORDERS.apply(params)
}

function day({ state }: DayParams): void {
	STARBASE_ORDERS.advance({ state })
	STARBASE_EFFECTS.clampShields({ state })
}

function month({ state }: StepParams): void {
	STARBASE_RINGS.month({ state }) // M33
	STARBASE_DEFENSE.repair({ state })
	for (const starbase of state.starbases.bases) STARBASE_DEFENSE.refresh({ state, starbase })
	for (let empire = 0; empire < state.stockpiles.length; empire++) STARBASE_INCOME.refresh({ state, empire })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Starbase buildings", source: STARBASE_EFFECTS.modifierSource }, { label: "Orbital rings", source: STARBASE_RINGS.modifierSource }], // M33
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const STARBASES = { registration, seed: STARBASE_ORDERS.seed, validate, apply, day, month }
