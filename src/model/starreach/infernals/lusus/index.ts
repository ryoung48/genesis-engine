import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import { FAUNA_SPECIES } from "@/model/starreach/actors/fauna/species"
import { COMBAT } from "@/model/starreach/combat"
import { FLAGS } from "@/model/starreach/flags"
import { FLEETS } from "@/model/starreach/fleets"
import type { EmpireRef, WatchEvent } from "@/model/starreach/infernals/lusus/types"
import type { LususParams } from "@/model/starreach/story-effects/types"
import { WORLD_SYSTEMS } from "@/model/starreach/world-change/systems"

const COUNTRY = "dummy_miners" // common/country_types/00_country_types.txt:2759; events/infernals_1_events.txt:1921 create_red_giant_miners
const STATION = "mining-station" // events/infernals_1_events.txt:1949-1952 create_mining_station owned by the miners
const SYSTEM_FLAG = "lusus_system"
const STATION_FLAG = "lusus_station"
const GUARDS_FLAG = "lusus_guards"
const STATION_DESTROYED = "infernals.2121" // common/on_actions/00_on_actions.txt:1746 infernals.2120 picks 2121, or 2122 once the final approach flags are set (events/infernals_1_events.txt:4655-4700)
const LOCKED = "infernals.2122"
const FINAL_FLAGS = ["situation_red_giant_reverse_inflation", "situation_red_giant_add_fuel", "situation_red_giant_stabilize_the_star", "situation_red_giant_continue_siphoning"]
const GUARDS_DESTROYED = "infernals.2151" // 00_on_actions.txt:1745 infernals.2150 forwards to 2151 for the owner of the station
const OFFSET = 1

function lastFleet({ state }: Pick<EmpireRef, "state">): number {
	return state.actors.fauna.fleets.at(-1)!.fleet
}

function setHostility({ state, empire, hostile }: EmpireRef & { hostile: boolean }): void {
	const miners = FAUNA_SPECIES.empireOf({ state, actor: FAUNA_SPECIES.country({ country: COUNTRY }).actor })
	if (miners >= 0) COMBAT.setHostile({ state, a: miners, b: empire, hostile })
}

function spawn({ state, empire, origin, op }: LususParams): void {
	if (op.op === "lusus-hostility") {
		setHostility({ state, empire, hostile: op.hostile })
		return
	}
	if (FLAGS.value({ state, empire, flag: SYSTEM_FLAG }) > 0) return
	const miners = FAUNA_SPECIES.actorFor({ state, country: COUNTRY, system: origin })
	COMBAT.setHostile({ state, a: miners, b: empire, hostile: true })
	const { system } = WORLD_SYSTEMS.spawn({ state, origin, initializer: op.initializer, hyperlane: true, distance: { min: op.min, max: op.max } })
	FAUNA_SPAWN.mix({ state, system, country: COUNTRY, mix: [{ design: STATION, count: 1 }], wanders: false })
	const station = lastFleet({ state })
	FAUNA_SPAWN.mix({ state, system, country: COUNTRY, mix: op.guards, wanders: false })
	const guards = lastFleet({ state })
	FLAGS.atLeast({ state, empire, flag: SYSTEM_FLAG, amount: system + OFFSET })
	FLAGS.atLeast({ state, empire, flag: STATION_FLAG, amount: station + OFFSET })
	FLAGS.atLeast({ state, empire, flag: GUARDS_FLAG, amount: guards + OFFSET })
}

function systemOf({ state, empire }: EmpireRef): number {
	return FLAGS.value({ state, empire, flag: SYSTEM_FLAG }) - OFFSET
}

function gone({ state, empire, flag }: EmpireRef & { flag: string }): boolean {
	const held = FLAGS.value({ state, empire, flag })
	return held > 0 && FLEETS.find({ state, id: held - OFFSET }) === undefined
}

function watch({ state, empire }: EmpireRef): WatchEvent[] {
	const system = systemOf({ state, empire })
	if (system < 0) return []
	const found: WatchEvent[] = []
	if (gone({ state, empire, flag: STATION_FLAG })) {
		delete FLAGS.of({ state, empire })[STATION_FLAG]
		found.push({ event: FINAL_FLAGS.some((flag) => FLAGS.value({ state, empire, flag }) > 0) ? LOCKED : STATION_DESTROYED, system })
	}
	if (gone({ state, empire, flag: GUARDS_FLAG })) {
		delete FLAGS.of({ state, empire })[GUARDS_FLAG]
		if (FLAGS.value({ state, empire, flag: STATION_FLAG }) > 0) found.push({ event: GUARDS_DESTROYED, system })
	}
	return found
}

export const INFERNAL_LUSUS = { spawn, watch, systemOf, EVENTS: [STATION_DESTROYED, LOCKED, GUARDS_DESTROYED, "infernals.2125", "infernals.2130", "infernals.2140", "infernals.2145"] }
