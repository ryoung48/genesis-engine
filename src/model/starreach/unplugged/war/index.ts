import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import { ROSTER } from "@/model/starreach/armies/roster"
import { ECONOMY } from "@/model/starreach/economy"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { SPAWN } from "@/model/starreach/events/spawn"
import { FLEETS } from "@/model/starreach/fleets"
import { BODIES } from "@/model/starreach/generation/bodies"
import { TABLES } from "@/model/starreach/tables"
import type { EmpireRef, StateRef } from "@/model/starreach/unplugged/types"
import type { WarRef } from "@/model/starreach/unplugged/war/types"

const LEGACY = TABLES.extremeFrontiers().unplugged.legacy
const REMAINS_SITE = "pre-ftl-remains-site"
const ASSAULT = "assault"
const GARRISON = "garrison"

function homeColony({ state, empire }: EmpireRef) {
	const body = ECONOMY.homeBody({ state, empire })
	return state.colonies.find((colony) => colony.body === body)
}

function garrison({ state, empire }: EmpireRef): void {
	const colony = homeColony({ state, empire })
	if (colony === undefined) return
	const mods = ROSTER.mods({ state, empire, cache: new Map() })
	for (let index = 0; index < LEGACY.armies; index++) ROSTER.create({ state, empire, kind: ASSAULT, place: GARRISON, colony: colony.id, ship: ROSTER.NO_SHIP, landingLeft: 0, mods })
}

function open({ state, empire }: EmpireRef): void {
	const system = state.galaxy.homes[empire]!
	FAUNA_SPAWN.mix({ state, system, country: LEGACY.countries.assimilator, mix: [{ design: LEGACY.designs.corvette, count: LEGACY.startFleetShips }], wanders: false })
	state.unplugged.civilWar.push({ empire, fleet: state.actors.fauna.fleets.at(-1)!.fleet, won: false })
	garrison({ state, empire })
}

function remainsBody({ state, empire }: EmpireRef): number {
	return BODIES.ofSystem({ state, system: state.galaxy.homes[empire]! }).find((body) => state.worlds.systems.specialOps[body]?.flags.includes(LEGACY.preFtlCarrierFlag) === true) ?? -1
}

function win({ state, war }: WarRef): void {
	war.won = true
	const body = remainsBody({ state, empire: war.empire })
	if (body < 0) return
	SPAWN.createSite({ state, empire: war.empire, site: REMAINS_SITE, system: state.galaxy.homes[war.empire]!, body, rng: EVENT_ROLLS.rng({ state, key: `unplugged:remains:${war.empire}` }) })
}

function month({ state }: StateRef): void {
	for (const war of state.unplugged.civilWar) if (!war.won && FLEETS.find({ state, id: war.fleet }) === undefined) win({ state, empire: war.empire, war })
}

export const UNPLUGGED_WAR = { open, month }
