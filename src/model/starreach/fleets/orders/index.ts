import { COMMAND_LIMIT } from "@/model/starreach/fleets/command-limit"
import { FLEET_SHARE } from "@/model/starreach/diplomacy/federations/fleet/share"
import { FLEETS } from "@/model/starreach/fleets"
import type { MergeParams, MoveParams, OrderCommandParams, OwnedParams, OwnedResult, SplitParams } from "@/model/starreach/fleets/orders/types"
import type { Fleet, FleetResult } from "@/model/starreach/fleets/types"

function groupable({ role }: Pick<Fleet, "role">): boolean {
	return role === "military" || role === "transport"
}

function owned({ state, empire, fleet }: OwnedParams): OwnedResult {
	const found = FLEETS.find({ state, id: fleet })
	if (found === undefined) return { accepted: false, reason: "unknown-fleet" }
	if (found.empire !== empire && !FLEET_SHARE.controls({ state, empire, fleet: found })) return { accepted: false, reason: "not-owner" } // M51f the federation president commands federation ships
	return { accepted: true }
}

function validateMove({ state, command }: MoveParams): FleetResult {
	const checked = owned({ state, empire: command.empire, fleet: command.fleet })
	if (!checked.accepted) return checked
	if (command.stops.length === 0) return { accepted: false, reason: "no-stops" }
	for (const stop of command.stops) {
		if (!Number.isInteger(stop) || stop < 0 || stop >= state.galaxy.systemCount) return { accepted: false, reason: "unknown-system" }
	}
	const fleet = FLEETS.find({ state, id: command.fleet })!
	if (fleet.jump.windup > 0) return { accepted: false, reason: "jumping" }
	if (FLEETS.plan({ state, fleet, stops: command.stops }) === null) return { accepted: false, reason: "unreachable" }
	return { accepted: true }
}

function validateMerge({ state, command }: MergeParams): FleetResult {
	for (const id of [command.into, command.from]) {
		const checked = owned({ state, empire: command.empire, fleet: id })
		if (!checked.accepted) return checked
	}
	if (command.into === command.from) return { accepted: false, reason: "same-fleet" }
	const into = FLEETS.find({ state, id: command.into })!
	const from = FLEETS.find({ state, id: command.from })!
	if (into.empire !== from.empire) return { accepted: false, reason: "not-owner" } // M51f ships keep their builder's designs
	if (into.role !== from.role || !groupable(into)) return { accepted: false, reason: "not-military" }
	if (into.travelLeft > 0 || from.travelLeft > 0) return { accepted: false, reason: "in-transit" }
	if (into.jump.windup > 0 || from.jump.windup > 0) return { accepted: false, reason: "jumping" }
	if (into.system !== from.system) return { accepted: false, reason: "different-systems" }
	if (!COMMAND_LIMIT.admits({ state, fleet: into, joining: from.ships })) return { accepted: false, reason: "over-command-limit" }
	return { accepted: true }
}

function validateSplit({ state, command }: SplitParams): FleetResult {
	const checked = owned({ state, empire: command.empire, fleet: command.fleet })
	if (!checked.accepted) return checked
	const fleet = FLEETS.find({ state, id: command.fleet })!
	if (!groupable(fleet)) return { accepted: false, reason: "not-military" }
	if (command.ships.some((id) => !fleet.ships.some((ship) => ship.id === id))) return { accepted: false, reason: "unknown-ship" }
	const moved = new Set(command.ships).size
	if (moved === 0 || moved >= fleet.ships.length) return { accepted: false, reason: "empty-split" }
	return { accepted: true }
}

function validate({ state, command }: OrderCommandParams): FleetResult {
	if (state.stockpiles[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	switch (command.kind) {
		case "move-fleet":
			return validateMove({ state, command })
		case "merge-fleet":
			return validateMerge({ state, command })
		case "split-fleet":
			return validateSplit({ state, command })
	}
}

function applyMerge({ state, command }: MergeParams): void {
	const into = FLEETS.find({ state, id: command.into })!
	const from = FLEETS.find({ state, id: command.from })!
	into.ships.push(...from.ships)
	FLEETS.remove({ state, fleet: from })
}

function applySplit({ state, command }: SplitParams): void {
	const fleet = FLEETS.find({ state, id: command.fleet })!
	const moved = new Set(command.ships)
	const ships = fleet.ships.filter((ship) => moved.has(ship.id))
	fleet.ships = fleet.ships.filter((ship) => !moved.has(ship.id))
	const created = FLEETS.spawn({ state, empire: fleet.empire, system: fleet.system, role: fleet.role, ships })
	created.pin = fleet.pin
	created.route = fleet.route.map((step) => ({ ...step }))
	created.travelLeft = fleet.travelLeft
	created.at = { ...fleet.at }
	created.leg = { ...fleet.leg }
	created.flight = fleet.flight && { ...fleet.flight }
}

function apply({ state, command }: OrderCommandParams): void {
	switch (command.kind) {
		case "move-fleet":
			return FLEETS.order({ state, fleet: FLEETS.find({ state, id: command.fleet })!, stops: command.stops })
		case "merge-fleet":
			return applyMerge({ state, command })
		case "split-fleet":
			return applySplit({ state, command })
	}
}

export const FLEET_ORDERS = { owned, validate, apply }
