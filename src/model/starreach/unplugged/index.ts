import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { ECONOMY } from "@/model/starreach/economy"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { SITUATION } from "@/model/starreach/situations"
import { SITUATION_STARTS } from "@/model/starreach/situations/starts"
import { UNPLUGGED_IDENTITY } from "@/model/starreach/unplugged/identity"
import { UNPLUGGED_AFTERMATH } from "@/model/starreach/unplugged/aftermath"
import { UNPLUGGED_WAR } from "@/model/starreach/unplugged/war"
import { UNPLUGGED_LEGACY } from "@/model/starreach/unplugged/legacy"
import type { EmpireRef, StateRef } from "@/model/starreach/unplugged/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.extremeFrontiers()
const CONSTANTS = TABLE.unplugged.constants[0]
const STARTED = "unplugged_has_started_identity_situation_flag"
const BATTLEFIELD = "unplugged-battlefield" // unplugged_initializers.txt:77-80
const BATTLEFIELD_DAYS = 3600 // unplugged_initializers.txt:80 (days = 3600)
const FINISHED = "unplugged_has_finished_identity_situation_flag"

function isUnplugged({ state, empire }: EmpireRef): boolean {
	return state.empireTypes[empire]?.origin === CONSTANTS.origin
}

function begin({ state, empire }: EmpireRef): void {
	const flags = FLAGS.of({ state, empire })
	if (UNPLUGGED_IDENTITY.active({ state, empire }) !== undefined || (flags[FINISHED] ?? 0) > 0 || (flags[STARTED] ?? 0) <= 0) return
	if ((state.factions[empire]?.list.length ?? 0) === 0) {
		delete flags[STARTED]
		return
	}
	const created = SITUATION.start({ state, type: CONSTANTS.situation, empire, target: -1 })
	UNPLUGGED_IDENTITY.start({ state, empire })
	const approaches = SITUATION.row({ type: CONSTANTS.situation }).approaches
	created.approach = approaches[EVENT_ROLLS.rng({ state, key: `unplugged:identity:approach:${empire}` }).randint(0, approaches.length - 1)]!.id
}

function setup({ state, empire }: EmpireRef): void {
	PLANET_EFFECTS.addModifier({ state, body: ECONOMY.homeBody({ state, empire }), id: BATTLEFIELD, days: BATTLEFIELD_DAYS })
	UNPLUGGED_IDENTITY.refreshCommanders({ state, empire })
	UNPLUGGED_WAR.open({ state, empire })
}

function month({ state }: StateRef): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!isUnplugged({ state, empire }) || !SITUATION_STARTS.playing({ state, empire })) continue
		UNPLUGGED_LEGACY.create({ state })
		if (SITUATION_STARTS.once({ state, key: `unplugged:setup:${empire}` })) setup({ state, empire })
		begin({ state, empire })
		UNPLUGGED_IDENTITY.month({ state, empire })
	}
	UNPLUGGED_WAR.month({ state })
	UNPLUGGED_AFTERMATH.month({ state })
}

const registration: DomainRegistration = { modifierSources: [], aiSteps: [], monthlySteps: [month], generationSteps: [] }

export const UNPLUGGED = { registration }
