import { COLONY } from "@/model/starreach/colonies"
import { TABLES } from "@/model/starreach/tables"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import type { ShareRef, SystemValueRef } from "@/model/starreach/war/occupation/value/types"

const CONSTANTS = TABLES.war().constants[0]
const NONE = 0

function systemValue({ state, system, owner }: SystemValueRef): number {
	const colonies = state.colonies.filter((colony) => colony.system === system && colony.empire === owner)
	const pops = colonies.reduce((sum, colony) => sum + COLONY.totalPops({ groups: colony.groups }), 0)
	const upgraded = state.starbases.bases.some((base) => base.system === system && base.empire === owner && base.level > 0)
	return CONSTANTS.occupationBaseValue + CONSTANTS.occupationPlanetValue * colonies.length + CONSTANTS.occupationPopValue * pops + (upgraded ? CONSTANTS.occupationStarbaseValue : NONE)
}

function occupiedBy({ state, system, owner, by }: SystemValueRef & Pick<ShareRef, "by">): boolean {
	const entry = OCCUPATION.of({ state, system })
	if (entry !== undefined && by.includes(entry.occupier)) return true
	return state.colonies.some((colony) => colony.system === system && colony.empire === owner && by.includes(colony.occupier))
}

function share({ state, empire, by }: ShareRef): number {
	let total = NONE
	let held = NONE
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner !== empire) return
		const value = systemValue({ state, system, owner })
		total += value
		if (occupiedBy({ state, system, owner, by })) held += value
	})
	return total > NONE ? held / total : NONE
}

export const WAR_OCCUPATION_VALUE = { share }
