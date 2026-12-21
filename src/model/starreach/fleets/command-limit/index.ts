import type { JoinParams, LimitParams, UsedParams } from "@/model/starreach/fleets/command-limit/types"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"

const COMMAND_LIMIT_BASE = 100

function limit({ state, fleet }: LimitParams): number {
	return COMMAND_LIMIT_BASE + (FLEETS.modifiersOf({ state, fleet })["command-limit"] ?? 0)
}

function used({ state, empire, ships }: UsedParams): number {
	let total = 0
	for (const ship of ships) total += SHIPS.navalSize({ state, empire, ship })
	return total
}

function admits({ state, fleet, joining }: JoinParams): boolean {
	const load = used({ state, empire: fleet.empire, ships: fleet.ships }) + used({ state, empire: fleet.empire, ships: joining })
	return load <= limit({ state, fleet })
}

function overflow({ state, fleet }: LimitParams): number[] {
	const cap = limit({ state, fleet })
	const excess: number[] = []
	let load = 0
	for (const ship of fleet.ships) {
		load += SHIPS.navalSize({ state, empire: fleet.empire, ship })
		if (load > cap) {
			excess.push(ship.id)
			load -= SHIPS.navalSize({ state, empire: fleet.empire, ship })
		}
	}
	return excess
}

export const COMMAND_LIMIT = { COMMAND_LIMIT_BASE, limit, used, admits, overflow }
