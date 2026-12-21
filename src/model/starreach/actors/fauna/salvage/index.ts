import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { AliveParams, PayParams } from "@/model/starreach/actors/fauna/salvage/types"
import type { StateRef } from "@/model/starreach/actors/fauna/types"
import { FLEETS } from "@/model/starreach/fleets"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.fauna().constants[0]
const CLASSES = new Map(TABLES.fauna().shipClasses.map((row) => [row.id, row]))

function alive({ state, fleet }: AliveParams): number {
	let total = 0
	for (const ship of fleet.ships) {
		const entry = state.actors.classes.find((item) => item.empire === fleet.empire && item.design === ship.design)
		total += CLASSES.get(entry?.ship ?? "")?.salvageEnergy ?? 0
	}
	return total
}

function killer({ state, record }: Pick<PayParams, "state" | "record">): number {
	const ships = new Map<number, number>()
	for (const fleet of state.fleets.fleets) {
		if (fleet.system !== record.system || fleet.role !== "military" || ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) !== "regular") continue
		ships.set(fleet.empire, (ships.get(fleet.empire) ?? 0) + fleet.ships.length)
	}
	let best = -1
	for (const [empire, count] of ships) if (best < 0 || count > ships.get(best)! || (count === ships.get(best)! && empire < best)) best = empire
	return best
}

function pay({ state, record, amount }: PayParams): void {
	const empire = killer({ state, record })
	if (empire >= 0) state.stockpiles[empire]!.resources.energy += amount * C.salvageShare
}

function month({ state }: StateRef): void {
	const kept = []
	for (const record of state.actors.fauna.fleets) {
		const fleet = FLEETS.find({ state, id: record.fleet })
		const left = fleet === undefined ? 0 : alive({ state, fleet })
		if (record.salvage > left) pay({ state, record, amount: record.salvage - left })
		if (fleet === undefined) continue
		record.salvage = left
		record.system = fleet.system
		kept.push(record)
	}
	state.actors.fauna.fleets = kept
}

export const FAUNA_SALVAGE = { month, alive } // M35 the vivarium recomputes a snared fleet's salvage
