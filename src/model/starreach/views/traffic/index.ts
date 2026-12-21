import { FLEET_INFO } from "@/model/starreach/fleets/info"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import type { Fleet, FleetRef } from "@/model/starreach/fleets/types"
import { TICK } from "@/model/starreach/tick"
import type { FleetTracks, PowerEntry, TrafficParams } from "@/model/starreach/views/traffic/types"

const TRACK_STRIDE = 10
const NO_LANE = -1
const POWER = new WeakMap<Fleet, PowerEntry>()
const roles = [
	"military",
	"transport",
	"survey",
	"construction",
	"colony",
] as const

function powerOf({ state, fleet }: FleetRef): number {
	const month = Math.floor(state.day / TICK.DAYS_PER_MONTH)
	const found = POWER.get(fleet)
	if (found !== undefined && found.month === month && found.ships === fleet.ships.length) return found.power
	const power = FLEET_POWER.of({ state, fleet })
	POWER.set(fleet, { month, ships: fleet.ships.length, power })
	return power
}

function tracks({ state, view, surveyed }: TrafficParams): FleetTracks {
	const rows: number[] = []
	for (const fleet of state.fleets.fleets) {
		if (fleet.ships.length === 0) continue
		const own = view.kind === "empire" && view.empire === fleet.empire
		const moving = fleet.travelLeft > 0 && fleet.route.length > 0
		const to = moving ? fleet.route[0]!.system : NO_LANE
		if (
			view.kind === "empire" &&
			!own &&
			surveyed[fleet.system] !== 1 &&
			(to === NO_LANE || surveyed[to] !== 1)
		)
			continue
		let progress = 0
		let rate = 0
		if (moving) {
			const laneStart = fleet.leg.total - fleet.leg.lane
			const elapsed = fleet.leg.total - fleet.travelLeft
			if (elapsed > laneStart && fleet.leg.lane > 0) {
				progress = Math.min(1, (elapsed - laneStart) / fleet.leg.lane)
				rate = 1 / fleet.leg.lane
			}
		}
		rows.push(
			fleet.system,
			to,
			progress,
			rate,
			fleet.empire,
			fleet.role === "military" ? powerOf({ state, fleet }) : 0,
			roles.indexOf(fleet.role),
			fleet.id,
			fleet.ships.length,
			view.kind === "all" || own
				? FLEET_INFO.workPercent({ state, fleet })
				: -1,
		)
	}
	return { data: Float32Array.from(rows) }
}

export const TRAFFIC = { TRACK_STRIDE, roles, tracks }
