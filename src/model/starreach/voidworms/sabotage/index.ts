import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { SITUATION } from "@/model/starreach/situations"
import { SITUATION_STARTS } from "@/model/starreach/situations/starts"
import { TABLES } from "@/model/starreach/tables"
import type { StateRef } from "@/model/starreach/voidworms/sabotage/types"

const C = TABLES.voidworms().constants[0]
const TYPE = "situation-sabotage"
const ORIGIN = "treasure-hunters"

function month({ state }: StateRef): void {
	if (ACTOR_SCHEDULE.midYears({ state }) < C.sabotageDelayYears) return
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || state.empireTypes[empire]?.origin !== ORIGIN) continue
		if (SITUATION_STARTS.once({ state, key: `voidworms:sabotage:${empire}` })) SITUATION.start({ state, type: TYPE, empire, target: -1 })
	}
}

export const VOIDWORM_SABOTAGE = { month }
