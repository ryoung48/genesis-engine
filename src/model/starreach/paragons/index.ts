import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CHAIN_STARTS } from "@/model/starreach/paragons/starts" // M42b
import { RENOWNED } from "@/model/starreach/paragons/renowned"
import { SKRAND } from "@/model/starreach/paragons/skrand"
import { TIMERS } from "@/model/starreach/paragons/timers"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

function month({ state }: StepParams): void {
	SKRAND.found({ state })
	for (const timer of TIMERS.due({ state })) {
		if (timer.event === RENOWNED.DRAW_EVENT) RENOWNED.draw({ state, empire: timer.empire })
		else SKRAND.fire({ state, empire: timer.empire, event: timer.event })
	}
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && state.stockpiles[empire] !== undefined) RENOWNED.lottery({ state, empire })
	}
	CHAIN_STARTS.month({ state })
	SKRAND.settle({ state })
}

const registration: DomainRegistration = { modifierSources: [], aiSteps: [], monthlySteps: [month], generationSteps: [] }

export const PARAGONS = { registration, month }
