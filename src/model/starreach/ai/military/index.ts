import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { BIO_SHIPS } from "@/model/starreach/bio-ships" // M35
import { BIO_SET } from "@/model/starreach/bio-ships/set" // M35
import { AI_ECONOMY } from "@/model/starreach/ai/economy"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import type { BuildParams, EmpireParams, GroupParams, Want } from "@/model/starreach/ai/military/types"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { DESIGNER } from "@/model/starreach/designs"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { FLEETS } from "@/model/starreach/fleets"
import { HULL_LIMITS } from "@/model/starreach/fleets/hull-limits"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { NAVAL } from "@/model/starreach/starbases/naval"
import type { HullId } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const AI_SHIP_SAVING_MONTHS = 12
const HULLS_BEST_FIRST: readonly ShipKind[] = ["ember-battleship", "ember-cruiser", "battleship", "cruiser", "destroyer", "frigate", "corvette"] // M43g

function queuedUpkeep({ state, empire }: EmpireParams): number {
	const stock = state.stockpiles[empire]!
	let total = 0
	for (const yard of state.fleets.yards) {
		if (yard.empire !== empire) continue
		for (const order of yard.orders.filter((entry) => !SHIPS.isCivilian(entry.kind))) total += SHIPS.spec({ state, empire, kind: order.kind, design: order.design }).upkeepEnergy * stock.navalUpkeepMult
	}
	return total
}

function queuedFoodUpkeep({ state, empire }: EmpireParams): number {
	let total = 0
	for (const yard of state.fleets.yards) {
		if (yard.empire !== empire) continue
		for (const order of yard.orders.filter((entry) => !SHIPS.isCivilian(entry.kind))) total += SHIPS.spec({ state, empire, kind: order.kind, design: order.design }).upkeepFood
	}
	return total
} // M35

function affordsFood({ state, empire, kind }: BuildParams): boolean {
	const stock = state.stockpiles[empire]!
	const design = DESIGNER.current({ state, empire, hull: kind as HullId })
	const next = design === undefined ? 0 : design.stats.upkeepFood
	if (next === 0) return true
	const projected = stock.net.food - queuedFoodUpkeep({ state, empire }) - next
	return projected >= 0 || stock.resources.food + AI_ECONOMY.AI_DEFICIT_LEAD_MONTHS * projected >= 0
} // M35 a bio fleet is fed from the food income, so the AI stops building when the next hull's upkeep would run the stock dry

function costOf({ state, empire, kind }: BuildParams): Record<string, number> {
	return SHIPYARDS.specOf({ state, command: { kind: "build-ship", empire, yard: SHIPYARDS.yardOf({ state, empire }), ship: kind } }).cost
}

function affordsEnergy({ state, empire, kind }: BuildParams): boolean {
	const stock = state.stockpiles[empire]!
	const design = DESIGNER.current({ state, empire, hull: kind as HullId })
	const next = (design === undefined ? 0 : design.stats.upkeepEnergy) * stock.navalUpkeepMult
	const projected = stock.net.energy - queuedUpkeep({ state, empire }) - next
	return projected >= 0 || stock.resources.energy + AI_ECONOMY.AI_DEFICIT_LEAD_MONTHS * projected >= 0
}

function budgetShort({ state, empire, kind }: BuildParams): number {
	const cost = costOf({ state, empire, kind })
	let short = 0
	for (const [resource, amount] of Object.entries(cost)) short = Math.max(short, amount - AI_BUDGET.available({ state, empire, category: "ships", resource }))
	return short
}

function monthsToAfford({ state, empire, kind }: BuildParams): number {
	const short = budgetShort({ state, empire, kind })
	if (short <= 0) return 0
	const income = state.stockpiles[empire]!.net.alloys
	return income <= 0 ? Number.POSITIVE_INFINITY : short / income
}

function bioWants({ state, empire }: EmpireParams): Want[] {
	const yard = SHIPYARDS.yardOf({ state, empire })
	const buildable = BIO_SHIPS.STAGE_ONE.filter((kind) => SHIPS.buildable({ state, empire, kind }) && yard >= 0)
	const basis = NAVAL.cap({ state, empire })
	const context = OFFERS.context({ state, empire })
	const total = buildable.reduce((sum, kind) => sum + BIO_SHIPS.fraction({ kind, context }), 0)
	const rows: Want[] = []
	for (const kind of buildable) {
		const design = DESIGNER.current({ state, empire, hull: kind })
		if (design === undefined) continue
		const target = (BIO_SHIPS.fraction({ kind, context }) / total) * (basis / design.stats.navalSize)
		const count = BIO_SHIPS.owned({ state, empire, kind }) + SHIPYARDS.queued({ state, empire, kind })
		if (count < target) rows.push({ kind, ratio: count / target })
	}
	return rows.sort((a, b) => a.ratio - b.ratio || BIO_SHIPS.STAGE_ONE.indexOf(a.kind as HullId) - BIO_SHIPS.STAGE_ONE.indexOf(b.kind as HullId))
} // M35 a bio fleet builds stage one hulls and counts its grown ships toward the family's share of the ai_ship_data fractions

function wants({ state, empire }: EmpireParams): Want[] {
	if (BIO_SET.uses({ state, empire })) return bioWants({ state, empire }) // M35
	const yard = SHIPYARDS.yardOf({ state, empire })
	const buildable = HULLS_BEST_FIRST.filter((kind) => SHIPS.buildable({ state, empire, kind }) && yard >= 0)
	const basis = NAVAL.cap({ state, empire })
	const context = OFFERS.context({ state, empire })
	const weight = (kind: ShipKind) => CONDITIONS.weight({ weight: COMPONENTS.hull({ id: kind as HullId }).aiFraction, context })
	const total = buildable.reduce((sum, kind) => sum + weight(kind), 0)
	const rows: Want[] = []
	for (const kind of buildable) {
		const design = DESIGNER.current({ state, empire, hull: kind as HullId })
		if (design === undefined) continue
		const target = (weight(kind) / total) * (basis / design.stats.navalSize)
		const count = HULL_LIMITS.owned({ state, empire, kind }) + SHIPYARDS.queued({ state, empire, kind })
		if (count < target) rows.push({ kind, ratio: count / target })
	}
	return rows.sort((a, b) => a.ratio - b.ratio || HULLS_BEST_FIRST.indexOf(a.kind) - HULLS_BEST_FIRST.indexOf(b.kind))
}

function nextHull({ state, empire }: EmpireParams): ShipKind | undefined {
	const yard = SHIPYARDS.yardOf({ state, empire })
	for (const { kind } of wants({ state, empire })) {
		if (!affordsEnergy({ state, empire, kind }) || !affordsFood({ state, empire, kind })) continue // M35
		const command = { kind: "build-ship", empire, yard, ship: kind } as const
		const result = SHIPYARDS.validate({ state, command })
		const funded = AI_BUDGET.affords({ state, empire, category: "ships", cost: costOf({ state, empire, kind }) })
		if (result.accepted && funded) return kind
		const saving = result.accepted || ("reason" in result && result.reason === "unaffordable")
		const months = monthsToAfford({ state, empire, kind })
		if (saving && months > 0 && months <= AI_SHIP_SAVING_MONTHS) return undefined
	}
	return undefined
}

function build({ state, empire }: EmpireParams): void {
	const yard = SHIPYARDS.yardOf({ state, empire })
	for (;;) {
		const kind = nextHull({ state, empire })
		if (kind === undefined) return
		if (!AI_BUDGET.apply({ state, category: "ships", command: { kind: "build-ship", empire, yard, ship: kind } }).accepted) return
	}
}

function stationary({ state, empire }: EmpireParams): Fleet[] {
	return FLEETS.ofRole({ state, empire, role: "military" }).filter((fleet) => fleet.travelLeft === 0 && fleet.route.length === 0 && fleet.jump.windup === 0)
}

function ledFleets({ state, empire }: EmpireParams): Set<number> {
	return new Set(state.leaders[empire]!.roster.flatMap((leader) => (leader.assignment.kind === "fleet" ? [leader.assignment.id] : [])))
}

function anchorOf({ state, empire, fleets }: GroupParams): Fleet {
	const led = ledFleets({ state, empire })
	return [...fleets].sort(
		(a, b) => Number(led.has(b.id)) - Number(led.has(a.id)) || FLEET_POWER.of({ state, fleet: b }) - FLEET_POWER.of({ state, fleet: a }) || a.id - b.id,
	)[0]!
}

function consolidate({ state, empire }: EmpireParams): void {
	const bySystem = new Map<number, Fleet[]>()
	for (const fleet of stationary({ state, empire })) bySystem.set(fleet.system, [...(bySystem.get(fleet.system) ?? []), fleet])
	const led = ledFleets({ state, empire })
	for (const fleets of bySystem.values()) {
		if (fleets.length < 2) continue
		const anchor = anchorOf({ state, empire, fleets })
		for (const fleet of fleets) {
			if (fleet === anchor || led.has(fleet.id)) continue
			const command = { kind: "merge-fleet", empire, into: anchor.id, from: fleet.id } as const
			if (COMMANDS.validate({ state, command }).accepted) COMMANDS.apply({ state, command })
		}
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		build({ state, empire })
		consolidate({ state, empire })
	}
}

export const AI_MILITARY = { step, nextHull }
