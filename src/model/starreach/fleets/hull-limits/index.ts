import type { HullLimitParams, OpenParams } from "@/model/starreach/fleets/hull-limits/types"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"

const TITAN_CAP_PER_STARBASES = 4
const UNIQUE_HULLS = ["colossus", "juggernaut"]

function cap({ state, empire, kind }: HullLimitParams): number {
	if (kind === "titan" || kind === "bio-titan") return Math.floor(STARBASE_RECORDS.aboveOutpost({ state, empire }) / TITAN_CAP_PER_STARBASES) // M35
	return UNIQUE_HULLS.includes(kind) ? 1 : Number.POSITIVE_INFINITY
}

function owned({ state, empire, kind }: HullLimitParams): number {
	let count = 0
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire === empire) count += fleet.ships.filter((ship) => ship.kind === kind).length
	}
	return count
}

function open({ state, empire, kind, queued }: OpenParams): boolean {
	return owned({ state, empire, kind }) + queued < cap({ state, empire, kind })
}

export const HULL_LIMITS = { TITAN_CAP_PER_STARBASES, cap, owned, open }
