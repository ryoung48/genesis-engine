import { COMBAT } from "@/model/starreach/combat"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { EmpireOrbitParams, OrbitParams } from "@/model/starreach/armies/orbit/types"

function military({ state, system }: OrbitParams): Fleet[] {
	return state.fleets.fleets.filter((fleet) => fleet.system === system && fleet.travelLeft === 0 && fleet.role === "military" && fleet.ships.length > 0)
}

function hostileShips({ state, empire, system }: EmpireOrbitParams): boolean {
	return military({ state, system }).some((fleet) => COMBAT.hostile({ state, a: empire, b: fleet.empire }))
}

function controls({ state, empire, system }: EmpireOrbitParams): boolean {
	const owner = state.galaxy.systemOwner[system]!
	if (owner === empire) return true
	return owner >= 0 && COMBAT.hostile({ state, a: empire, b: owner }) && OCCUPATION.holds({ state, empire, system })
}

export const ORBIT = { military, hostileShips, controls }
