import { CARAVAN_DEALS } from "@/model/starreach/actors/caravaneers/deals"
import type { HomeRef, LaunchParams, ReachParams, TourRef } from "@/model/starreach/actors/caravaneers/tour/types"
import type { CaravanFleet, StateRef } from "@/model/starreach/actors/caravaneers/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLEETS } from "@/model/starreach/fleets"
import type { Fleet } from "@/model/starreach/fleets/types"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.caravaneers().constants[0]
const NO_FLEET = -1

function eligible({ state }: StateRef): number[] {
	const found: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.wars.eliminated.includes(empire) && !RELATIONS.genocidal({ state, empire })) found.push(empire)
	}
	return found
}

function tourSize({ count }: { count: number }): number {
	const index = C.tourThresholds.findIndex((threshold) => count > threshold)
	return index < 0 ? 1 : C.tourCounts[index]!
}

function launch({ index, launchDay }: LaunchParams): CaravanFleet {
	return { index, fleet: NO_FLEET, launchDay, phase: "docked", queue: [], nextTour: launchDay }
}

function spawn({ state, home }: HomeRef): Fleet {
	const system = state.galaxy.homes[home]!
	const ships = [
		...Array.from({ length: C.destroyers }, () => SHIPS.create({ state, empire: home, kind: "destroyer", design: CARAVAN_DEALS.designFor({ state, empire: home, hull: "destroyer" }) })),
		...Array.from({ length: C.cruisers }, () => SHIPS.create({ state, empire: home, kind: "cruiser", design: CARAVAN_DEALS.designFor({ state, empire: home, hull: "cruiser" }) })),
	]
	const fleet = FLEETS.spawn({ state, empire: home, system, role: "military", ships })
	SHIPS.refreshUpkeep({ state, empire: home })
	return fleet
}

function plan({ state, caravan }: TourRef): void {
	const fleet = FLEETS.find({ state, id: caravan.fleet })!
	const open = eligible({ state }).filter((empire) => FLEETS.etaDays({ state, fleet, to: state.galaxy.homes[empire]! }) >= 0)
	const rng = STATE.rng({ state })
	const pool = [...open]
	caravan.queue = []
	for (let count = tourSize({ count: eligible({ state }).length }); count > 0 && pool.length > 0; count--) {
		caravan.queue.push(pool.splice(rng.randint(0, pool.length - 1), 1)[0]!)
	}
	caravan.phase = caravan.queue.length > 0 ? "touring" : "docked"
	if (caravan.phase === "docked") caravan.nextTour = state.day + C.resetDays
}

function nearest({ state, caravan }: TourRef): number {
	const fleet = FLEETS.find({ state, id: caravan.fleet })!
	let best = -1
	let bestDays = Number.POSITIVE_INFINITY
	for (const empire of caravan.queue) {
		const days = FLEETS.etaDays({ state, fleet, to: state.galaxy.homes[empire]! })
		if (days >= 0 && days < bestDays) {
			best = empire
			bestDays = days
		}
	}
	return best
}

function reached({ state, caravan, fleet, target }: ReachParams): boolean {
	return FLEETS.arrived({ fleet, system: state.galaxy.homes[target]! }) && caravan.queue.includes(target)
}

function step({ state, caravan }: TourRef): number {
	const home = state.actors.caravaneers.home
	if (caravan.fleet === NO_FLEET) {
		if (state.day < caravan.launchDay) return -1
		caravan.fleet = spawn({ state, home }).id
		plan({ state, caravan })
	}
	const fleet = FLEETS.find({ state, id: caravan.fleet })
	if (fleet === undefined) return -1
	if (caravan.phase === "docked") {
		if (state.day >= caravan.nextTour) plan({ state, caravan })
		return -1
	}
	if (caravan.phase === "returning") {
		if (FLEETS.arrived({ fleet, system: state.galaxy.homes[home]! })) {
			caravan.phase = "docked"
			caravan.nextTour = state.day + C.resetDays
		}
		return -1
	}
	const here = caravan.queue.find((empire) => reached({ state, caravan, fleet, target: empire }))
	if (here !== undefined) {
		caravan.queue = caravan.queue.filter((empire) => empire !== here)
		return here
	}
	if (fleet.route.length === 0 && fleet.travelLeft === 0) {
		const next = nearest({ state, caravan })
		if (next < 0) {
			caravan.queue = []
			caravan.phase = "returning"
			FLEETS.order({ state, fleet, stops: [state.galaxy.homes[home]!] })
		} else FLEETS.order({ state, fleet, stops: [state.galaxy.homes[next]!] })
	}
	return -1
}

export const CARAVAN_TOUR = { launch, step, tourSize, eligible }
