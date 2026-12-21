import { FLEETS } from "@/model/starreach/fleets"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { PLANET_KILLERS } from "@/model/starreach/apocalypse/weapons"
import { PLANET_TARGETS } from "@/model/starreach/apocalypse/targets"
import type { ApocalypseRejection, ApocalypseResult, DestroyParams, HeldRef, LiveOrderRef, PlanetOrder, StateRef } from "@/model/starreach/apocalypse/types"

const COLOSSUS = "colossus"

function reject(reason: ApocalypseRejection): ApocalypseResult {
	return { accepted: false, reason }
}

function validate({ state, command }: DestroyParams): ApocalypseResult {
	if (state.stockpiles[command.empire] === undefined) return reject("invalid-empire")
	const fleet = FLEETS.find({ state, id: command.fleet })
	if (fleet === undefined) return reject("unknown-fleet")
	if (fleet.empire !== command.empire) return reject("not-fleet-owner")
	const ship = fleet.ships.find((entry) => entry.kind === COLOSSUS)
	if (ship === undefined) return reject("no-colossus")
	if (fleet.travelLeft > 0) return reject("fleet-moving")
	const system = state.worlds.bodies.system[command.body]
	if (system === undefined) return reject("unknown-body")
	if (system !== fleet.system) return reject("wrong-system")
	const row = PLANET_KILLERS.row({ weapon: command.weapon })
	if (row === undefined || !PLANET_KILLERS.unlocked({ state, empire: command.empire, row })) return reject("weapon-locked")
	if (state.apocalypse.orders.some((order) => order.fleet === fleet.id)) return reject("already-charging")
	if (state.apocalypse.cooldowns.some((entry) => entry.ship === ship.id && entry.until > state.day)) return reject("cooling-down")
	return PLANET_TARGETS.validate({ state, empire: command.empire, row, body: command.body }) === null ? { accepted: true } : reject("invalid-target")
}

function apply({ state, command }: DestroyParams): void {
	const fleet = FLEETS.find({ state, id: command.fleet })!
	const ship = fleet.ships.find((entry) => entry.kind === COLOSSUS)!
	const row = PLANET_KILLERS.row({ weapon: command.weapon })!
	state.apocalypse.orders.push({ empire: command.empire, fleet: fleet.id, ship: ship.id, body: command.body, weapon: command.weapon, endDay: state.day + row.windup })
}

function holds({ state, order, fleet }: HeldRef): boolean {
	if (fleet === undefined || fleet.travelLeft > 0 || fleet.system !== state.worlds.bodies.system[order.body]) return false
	if (!fleet.ships.some((ship) => ship.id === order.ship)) return false
	const row = PLANET_KILLERS.row({ weapon: order.weapon })
	return row !== undefined && PLANET_TARGETS.validate({ state, empire: order.empire, row, body: order.body }) === null
}

function fire({ state, order }: LiveOrderRef): void {
	const row = PLANET_KILLERS.row({ weapon: order.weapon })!
	PLANET_EFFECTS.apply({ state, empire: order.empire, row, body: order.body })
	state.apocalypse.cooldowns.push({ ship: order.ship, until: state.day + row.cooldown })
}

function day({ state }: StateRef): void {
	const { apocalypse } = state
	if (apocalypse.cooldowns.length > 0) apocalypse.cooldowns = apocalypse.cooldowns.filter((entry) => entry.until > state.day)
	if (apocalypse.orders.length === 0) return
	const keep: PlanetOrder[] = []
	for (const order of apocalypse.orders) {
		if (!holds({ state, order, fleet: FLEETS.find({ state, id: order.fleet }) })) continue
		if (state.day >= order.endDay) fire({ state, order })
		else keep.push(order)
	}
	apocalypse.orders = keep
}

export const PLANET_ORDERS = { validate, apply, day }
