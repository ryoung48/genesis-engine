import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"

export type FreshParams = {
	base: ArrayBuffer
	designation: string
}

export type DesignateParams = {
	state: GameState
	colony: Colony
	designation: string
}

export function designate({ state, colony, designation }: DesignateParams): void {
	SECTOR_RECORDS.sync({ state })
	const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
	record.designation = designation
	record.chosen = designation
}

export function freshColony({ base, designation }: FreshParams): { state: GameState; colony: Colony } {
	const state = STATE.deserialize(base.slice(0))
	const home = state.colonies[0]!
	home.queue.push({ kind: "blocker", target: "none", slot: "none", replaces: "", remaining: 1e9 })
	const system = state.galaxy.homes[0]!
	const first = state.worlds.systems.firstBody[system]!
	let body = first
	while (state.worlds.bodies.homeEmpire[body]! >= 0) body += 1
	const { deposits } = state.worlds
	deposits.generatorCap[body] = 2
	deposits.miningCap[body] = 2
	deposits.farmingCap[body] = 2
	deposits.districtSlots[body] = 2
	deposits.blockers[body] = []
	const colony = COLONY.found({ state, empire: 0, body, pops: 200 })
	colony.stability.amenities = 5000
	state.stockpiles[0]!.resources.minerals = 5000
	designate({ state, colony, designation })
	return { state, colony }
}
