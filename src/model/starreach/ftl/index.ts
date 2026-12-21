import { COMPONENTS } from "@/model/starreach/designs/components"
import { COMBAT } from "@/model/starreach/combat"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { FLEETS } from "@/model/starreach/fleets"
import { FLEET_ORDERS } from "@/model/starreach/fleets/orders"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import type { FleetRef, StopRule } from "@/model/starreach/fleets/types"
import type { BoldParams, DayParams, DistanceParams, InhibitParams, JumpParams, JumpResult } from "@/model/starreach/ftl/types"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { TABLES } from "@/model/starreach/tables"

const JUMP_DRIVE_COOLDOWN = 200
const JUMP_RANGE = 100
const JUMP_WINDUP_DAYS = TRAVEL.MOVEMENT.jumpWindupDays
const AI_JUMP_DRIVE_BRAVERY = 0.33
const INHIBITOR_TECHS = TABLES.ships().auras.find((aura) => aura.id === "ftl-inhibitor")!.prerequisites

function distance({ state, from, to }: DistanceParams): number {
	const { positions } = state.galaxy
	return Math.hypot(positions[from * 2]! - positions[to * 2]!, positions[from * 2 + 1]! - positions[to * 2 + 1]!)
}

function driveRange({ state, fleet }: FleetRef): number {
	let least = Number.POSITIVE_INFINITY
	for (const ship of fleet.ships) {
		const ftl = ship.design >= 0 ? state.designs[fleet.empire]!.designs[ship.design]!.ftl : null
		least = Math.min(least, ftl === null ? 0 : COMPONENTS.utility({ id: ftl }).jumpRange)
	}
	return least === Number.POSITIVE_INFINITY ? 0 : least
}

function range({ state, fleet }: FleetRef): number {
	return JUMP_RANGE * Math.max(0, 1 + (FLEETS.modifiersOf({ state, fleet })["jumpdrive-range"] ?? 0) + driveRange({ state, fleet }))
}

function inhibits({ state, system, empire }: InhibitParams): boolean {
	const base = STARBASE_RECORDS.baseAt({ state, system })
	if (base === undefined || base.level === 0 || !COMBAT.hostile({ state, a: base.empire, b: empire })) return false
	const outpost = STARBASE_RECORDS.outpostAt({ state, system })
	if (outpost === undefined || outpost.hp <= 0) return false
	return PREREQUISITES.met({ state, empire: base.empire, techs: INHIBITOR_TECHS })
}

const inhibitorStop: StopRule = ({ state, fleet, system }) => inhibits({ state, system, empire: fleet.empire })

function capable({ state, fleet }: FleetRef): boolean {
	return fleet.ships.every((ship) => ship.design >= 0 && state.designs[fleet.empire]!.designs[ship.design]!.stats.jump)
}

function validate({ state, command }: JumpParams): JumpResult {
	if (state.stockpiles[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const owned = FLEET_ORDERS.owned({ state, empire: command.empire, fleet: command.fleet })
	if (!owned.accepted) return owned
	const fleet = FLEETS.find({ state, id: command.fleet })!
	if (fleet.role !== "military") return { accepted: false, reason: "not-military" }
	if (!Number.isInteger(command.system) || command.system < 0 || command.system >= state.galaxy.systemCount) return { accepted: false, reason: "unknown-system" }
	if (fleet.travelLeft > 0) return { accepted: false, reason: "in-transit" }
	if (fleet.jump.windup > 0) return { accepted: false, reason: "jumping" }
	if (command.system === fleet.system) return { accepted: false, reason: "same-system" }
	if (!capable({ state, fleet })) return { accepted: false, reason: "no-jump-drive" }
	if (fleet.jump.cooldown > 0) return { accepted: false, reason: "on-cooldown" }
	if (FLEETS.pinned({ state, fleet })) return { accepted: false, reason: "inhibited" }
	if (distance({ state, from: fleet.system, to: command.system }) > range({ state, fleet })) return { accepted: false, reason: "out-of-range" }
	return { accepted: true }
}

function apply({ state, command }: JumpParams): void {
	const fleet = FLEETS.find({ state, id: command.fleet })!
	fleet.jump = { ...fleet.jump, target: command.system, windup: JUMP_WINDUP_DAYS }
	fleet.route = []
	fleet.holding = false
}

function land({ state, fleet }: FleetRef): void {
	fleet.system = fleet.jump.target
	fleet.flight = null
	fleet.at = TRAVEL.dock()
	fleet.inbound = 0
	fleet.focus = FLEETS.NO_FOCUS
	fleet.pin = FLEETS.NO_PIN
	fleet.holding = true
	const cooldownMult = Math.max(0, 1 + (FLEETS.modifiersOf({ state, fleet })["jumpdrive-cooldown"] ?? 0))
	fleet.jump = { target: -1, windup: 0, cooldown: Math.ceil(JUMP_DRIVE_COOLDOWN * cooldownMult) }
}

function day({ state }: DayParams): void {
	for (const fleet of state.fleets.fleets) {
		if (fleet.jump.windup > 0) {
			fleet.jump.windup -= 1
			if (fleet.jump.windup === 0) land({ state, fleet })
		} else if (fleet.jump.cooldown > 0) {
			fleet.jump.cooldown -= 1
		}
	}
}

function bold({ own, defender }: BoldParams): boolean {
	return own >= defender / AI_JUMP_DRIVE_BRAVERY
}

export const FTL = {
	JUMP_DRIVE_COOLDOWN,
	JUMP_RANGE,
	JUMP_WINDUP_DAYS,
	AI_JUMP_DRIVE_BRAVERY,
	inhibitorStop,
	inhibits,
	validate,
	apply,
	day,
	bold,
}
