import type { ConnectParams, LinkParams, StateRef } from "@/model/starreach/actors/bypasses/types"
import { ACTOR_LANES } from "@/model/starreach/actors/lanes"
import { WORLD_LANES } from "@/model/starreach/world-change/lanes"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"

function wormhole({ state, a, b }: LinkParams): void {
	state.actors.bypasses.push({ kind: "wormhole", a, b, active: true })
	WORLD_LANES.add({ state, a, b })
}

function gatewaySystems({ state }: StateRef): number[] {
	const found = new Set<number>()
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		for (const site of MEGASTRUCTURES.activeSites({ state, empire, completion: "gate-active" })) found.add(site.system)
	}
	return [...found].sort((x, y) => x - y)
}

function connect({ state, kind, a, b }: ConnectParams): void {
	if (a === b || ACTOR_LANES.isBypass({ state, a, b })) return
	state.actors.bypasses.push({ kind, a, b, active: true })
	WORLD_LANES.add({ state, a, b })
}

function relays({ state }: StateRef): void {
	const built = new Set<number>()
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		for (const site of MEGASTRUCTURES.activeSites({ state, empire, completion: "relay-active" })) built.add(site.system)
	}
	const { laneAdjOffset, laneAdjList } = state.galaxy
	for (const system of [...built].sort((x, y) => x - y)) {
		for (const next of laneAdjList.slice(laneAdjOffset[system]!, laneAdjOffset[system + 1]!)) {
			if (next > system && built.has(next)) connect({ state, kind: "relay", a: system, b: next })
		}
	}
}

function catapults({ state }: StateRef): void {
	const { positions } = state.galaxy
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		for (const site of MEGASTRUCTURES.activeSites({ state, empire, completion: "catapult-active" })) {
			const reach = MEGASTRUCTURES.reachOf({ site })
			for (let system = 0; system < state.galaxy.systemCount; system++) {
				if (state.galaxy.systemOwner[system] !== empire) continue
				const distance = Math.hypot(positions[site.system * 2]! - positions[system * 2]!, positions[site.system * 2 + 1]! - positions[system * 2 + 1]!)
				if (distance <= reach) connect({ state, kind: "catapult", a: site.system, b: system })
			}
		}
	}
}

function month({ state }: StateRef): void {
	relays({ state })
	catapults({ state })
	const systems = gatewaySystems({ state })
	const hub = systems[0]
	if (hub === undefined) return
	for (const system of systems.slice(1)) connect({ state, kind: "gateway", a: hub, b: system })
}

export const BYPASSES = { wormhole, gatewaySystems, connect, month }
