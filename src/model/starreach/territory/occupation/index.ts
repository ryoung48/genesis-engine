import type { HoldsRef, SetOccupationRef, SystemOccupation, SystemRef } from "@/model/starreach/territory/occupation/types"

function of({ state, system }: SystemRef): SystemOccupation | undefined {
	return state.territory.occupied.find((entry) => entry.system === system)
}

function holds({ state, empire, system }: HoldsRef): boolean {
	return of({ state, system })?.occupier === empire
}

function set({ state, system, occupier }: SetOccupationRef): void {
	const found = of({ state, system })
	if (found !== undefined) {
		found.occupier = occupier
		return
	}
	state.territory.occupied.push({ system, owner: state.galaxy.systemOwner[system]!, occupier })
}

function clear({ state, system }: SystemRef): void {
	state.territory.occupied = state.territory.occupied.filter((entry) => entry.system !== system)
}

export const OCCUPATION = { of, holds, set, clear }
