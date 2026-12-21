import { CLAIMS } from "@/model/starreach/claims"
import { FLAGS } from "@/model/starreach/flags"
import { STATIONS } from "@/model/starreach/territory/stations"
import type { EmpireTransferRef, SystemTransferRef } from "@/model/starreach/territory/transfer/types"

function system({ state, system: target, to }: SystemTransferRef): void {
	const from = state.galaxy.systemOwner[target]!
	if (state.galaxy.homes[from] === target) FLAGS.raise({ state, empire: to, flag: "has_conquered_homeworld" }) // M28
	state.galaxy.systemOwner[target] = to
	for (const outpost of state.territory.outposts) {
		if (outpost.system !== target) continue
		outpost.empire = to
		state.stockpiles[from]!.outposts -= 1
		state.stockpiles[to]!.outposts += 1
	}
	for (const station of state.territory.stations) {
		if (state.worlds.bodies.system[station.body] === target) station.empire = to
	}
	for (const base of state.starbases.bases) if (base.system === target) base.empire = to
	for (const colony of state.colonies) if (colony.system === target) colony.empire = to
	STATIONS.refresh({ state, empire: from })
	STATIONS.refresh({ state, empire: to })
	CLAIMS.prune({ state })
}

function empire({ state, from, to }: EmpireTransferRef): void {
	for (let target = 0; target < state.galaxy.systemCount; target++) {
		if (state.galaxy.systemOwner[target] === from) system({ state, system: target, to })
	}
}

export const TRANSFER = { system, empire }
