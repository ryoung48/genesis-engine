import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { PLANET_KILLERS } from "@/model/starreach/apocalypse/weapons"
import { PLANET_TARGETS } from "@/model/starreach/apocalypse/targets"
import type { EmpireParams, FleetParams, KindParams, Strike, StrikeParams } from "@/model/starreach/ai/apocalypse/types"
import { ARMIES } from "@/model/starreach/armies"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import { CAPITAL_YARDS } from "@/model/starreach/fleets/capital-yards"
import { HULL_LIMITS } from "@/model/starreach/fleets/hull-limits"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { OFFERS } from "@/model/starreach/research/offers"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const TITAN_MAX = 15
const TITAN_PER_COLONIES = 0.1
const TITAN_BASE = 1
const SAVING_FACTOR = 2
const PACIFIST_ETHICS = ["peaceful", "fanatic-peaceful"]
const SHIELDER = "shielder"

function enemies({ state, empire }: EmpireParams): number[] {
	return WAR_RECORDS.warsOf({ state, empire }).flatMap((war) => WAR_RECORDS.opposed({ war, empire }))
}

function pacifist({ state, empire }: EmpireParams): boolean {
	return OFFERS.context({ state, empire }).ethics.some((ethic) => PACIFIST_ETHICS.includes(ethic))
}

function titanTarget({ state, empire }: EmpireParams): number {
	const colonies = state.colonies.filter((colony) => colony.empire === empire).length
	return Math.min(TITAN_MAX, TITAN_BASE + Math.floor(TITAN_PER_COLONIES * colonies))
}

function afford({ state, empire, kind }: KindParams): boolean {
	const yard = SHIPYARDS.yardOf({ state, empire })
	if (yard < 0) return false
	const cost = SHIPYARDS.specOf({ state, command: { kind: "build-ship", empire, yard, ship: kind } }).cost.alloys ?? 0
	return state.stockpiles[empire]!.resources.alloys >= cost * SAVING_FACTOR
}

function enqueue({ state, empire, kind }: KindParams): void {
	if (!SHIPS.buildable({ state, empire, kind }) || !CAPITAL_YARDS.held({ state, empire }) || !afford({ state, empire, kind })) return
	COMMANDS.apply({ state, command: { kind: "build-ship", empire, yard: SHIPYARDS.yardOf({ state, empire }), ship: kind } })
}

function growTitans({ state, empire }: EmpireParams): void {
	const count = HULL_LIMITS.owned({ state, empire, kind: "titan" }) + SHIPYARDS.queued({ state, empire, kind: "titan" })
	if (count < titanTarget({ state, empire })) enqueue({ state, empire, kind: "titan" })
}

function growColossus({ state, empire }: EmpireParams): void {
	if (!state.techs[empire]!.includes("colossus") || enemies({ state, empire }).length === 0) return
	if (HULL_LIMITS.owned({ state, empire, kind: "colossus" }) + SHIPYARDS.queued({ state, empire, kind: "colossus" }) === 0) enqueue({ state, empire, kind: "colossus" })
}

function weaponOrder({ state, empire }: EmpireParams): StrikeParams["rows"] {
	const rows = PLANET_KILLERS.available({ state, empire })
	const preferShield = pacifist({ state, empire })
	return rows.sort((a, b) => Number(preferShield && b.weapon === SHIELDER) - Number(preferShield && a.weapon === SHIELDER) || PLANET_KILLERS.weight({ state, empire, row: b }) - PLANET_KILLERS.weight({ state, empire, row: a }) || a.id.localeCompare(b.id))
}

function strikeAt({ state, empire, rows, system }: StrikeParams & { system: number }): Strike | undefined {
	const foes = enemies({ state, empire })
	const bodies = state.colonies.filter((colony) => colony.system === system && foes.includes(ARMIES.holderOf({ state, colony: colony.id })))
	for (const row of rows) {
		for (const colony of bodies) if (PLANET_TARGETS.validate({ state, empire, row, body: colony.body }) === null) return { row, body: colony.body }
	}
	return undefined
}

function nearestFoe({ state, empire, fleet }: FleetParams): number | undefined {
	const foes = enemies({ state, empire })
	const systems = state.colonies.filter((colony) => foes.includes(ARMIES.holderOf({ state, colony: colony.id }))).map((colony) => colony.system)
	return systems.sort((a, b) => FLEETS.travelDays({ state, from: fleet.system, to: a, speed: 1 }) - FLEETS.travelDays({ state, from: fleet.system, to: b, speed: 1 }) || a - b).find((system) => FLEETS.travelDays({ state, from: fleet.system, to: system, speed: 1 }) >= 0)
}

function actWith({ state, empire, fleet }: FleetParams): void {
	if (fleet.travelLeft > 0 || fleet.route.length > 0 || state.apocalypse.orders.some((order) => order.fleet === fleet.id)) return
	const rows = weaponOrder({ state, empire })
	if (rows.length === 0) return
	const strike = strikeAt({ state, empire, fleet, rows, system: fleet.system })
	if (strike !== undefined) {
		COMMANDS.apply({ state, command: { kind: "destroy-planet", empire, fleet: fleet.id, body: strike.body, weapon: strike.row.weapon } })
		return
	}
	const system = nearestFoe({ state, empire, fleet })
	if (system !== undefined && system !== fleet.system) COMMANDS.apply({ state, command: { kind: "move-fleet", empire, fleet: fleet.id, stops: [system] } })
}

function fire({ state, empire }: EmpireParams): void {
	for (const fleet of FLEETS.ofRole({ state, empire, role: "military" })) if (fleet.ships.some((ship) => ship.kind === "colossus")) actWith({ state, empire, fleet })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire }) || ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || state.wars.eliminated.includes(empire)) continue
		growTitans({ state, empire })
		growColossus({ state, empire })
		fire({ state, empire })
	}
}

export const AI_APOCALYPSE = { step }
