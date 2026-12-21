import { ARMIES } from "@/model/starreach/armies"
import { ORBIT } from "@/model/starreach/armies/orbit"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import type { ClearRef, OwnerSystemRef, StepRef, SystemRef } from "@/model/starreach/war/occupation/types"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"

const RESTORED_HP = OUTPOSTS.OUTPOST_HP / 2

function invaders({ state, system, owner }: OwnerSystemRef): number[] {
	const found = new Set<number>()
	for (const fleet of ORBIT.military({ state, system })) if (COMBAT.hostile({ state, a: fleet.empire, b: owner })) found.add(fleet.empire)
	return [...found].sort((a, b) => a - b)
}

function restore({ state, system }: SystemRef): void {
	const owner = state.galaxy.systemOwner[system]!
	for (const outpost of state.territory.outposts) {
		if (outpost.system === system && outpost.empire === owner && outpost.hp < RESTORED_HP) outpost.hp = RESTORED_HP
	}
}

function releaseColonies({ state, system, occupier }: ClearRef): void {
	for (const colony of state.colonies) {
		if (colony.system === system && colony.occupier === occupier) ARMIES.release({ state, colony: colony.id })
	}
}

function liberate({ state, system, occupier }: ClearRef): void {
	OCCUPATION.clear({ state, system })
	releaseColonies({ state, system, occupier })
	restore({ state, system })
}

function occupy({ state }: StepRef): void {
	const broken = new Set<number>()
	for (const outpost of state.territory.outposts) if (outpost.hp <= 0) broken.add(outpost.system)
	for (const system of broken) {
		const owner = state.galaxy.systemOwner[system]!
		if (owner < 0 || OCCUPATION.of({ state, system }) !== undefined) continue
		if (state.territory.outposts.some((outpost) => outpost.system === system && outpost.empire === owner && outpost.hp > 0)) continue
		const found = invaders({ state, system, owner })
		if (found.length > 0) OCCUPATION.set({ state, system, occupier: found[0]! })
	}
}

function contested({ state, system, occupier }: ClearRef): boolean {
	const fleets = ORBIT.military({ state, system })
	if (fleets.some((fleet) => fleet.empire === occupier)) return false
	return fleets.some((fleet) => COMBAT.hostile({ state, a: fleet.empire, b: occupier }))
}

function sweep({ state }: StepRef): void {
	for (const entry of [...state.territory.occupied]) {
		const changed = state.galaxy.systemOwner[entry.system] !== entry.owner || !COMBAT.hostile({ state, a: entry.owner, b: entry.occupier })
		if (changed || contested({ state, system: entry.system, occupier: entry.occupier })) liberate({ state, system: entry.system, occupier: entry.occupier })
	}
}

function day({ state }: StepRef): void {
	occupy({ state })
	sweep({ state })
}

function heldColonies({ state, system }: SystemRef): number[] {
	return state.colonies.filter((colony) => colony.system === system && colony.occupier !== COLONY.NO_OCCUPIER).map((colony) => colony.id)
}

export const WAR_OCCUPATION = { RESTORED_HP, day, liberate, restore, heldColonies }
