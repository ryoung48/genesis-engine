import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { StateRef } from "@/model/starreach/actors/hostility/types"
import { COMBAT } from "@/model/starreach/combat"

function sync({ state }: StateRef): void {
	const count = state.galaxy.homes.length
	for (const record of state.actors.records) {
		if (!ACTOR_ROSTER.alwaysHostile({ state, empire: record.empire }) || state.wars.eliminated.includes(record.empire)) continue
		for (let other = 0; other < count; other++) {
			if (other !== record.empire && !state.wars.eliminated.includes(other)) COMBAT.setHostile({ state, a: record.empire, b: other, hostile: true })
		}
	}
}

export const ACTOR_HOSTILITY = { sync }
