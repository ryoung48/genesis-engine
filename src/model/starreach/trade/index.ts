import { COMBAT } from "@/model/starreach/combat"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import type { ColonySystemsParams, LocationParams, LogisticParams, SplitParams, TradeLocation } from "@/model/starreach/trade/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TRADE_CAP = 50000
const DEFICIT_WORKER_OUTPUT = -0.25
const DEFICIT_EMPIRE_SIZE = 1

const HULL_LOGISTIC_UPKEEP: Record<string, number> = { corvette: 1, destroyer: 2, cruiser: 4, battleship: 8 }

const LOCATION_MULT: Record<TradeLocation, number> = { docked: 0, friendly: 0.5, neutral: 1, hostile: 2 }

function split({ conversions, produced }: SplitParams): Record<string, number> {
	return Object.fromEntries(Object.entries(conversions).map(([resource, rate]) => [resource, produced * rate]))
}

function colonySystems({ state, empire }: ColonySystemsParams): Set<number> {
	const systems = new Set<number>()
	for (const colony of state.colonies) if (colony.empire === empire) systems.add(colony.system)
	return systems
}

function locationOf({ state, empire, system, colonySystems: docked }: LocationParams): TradeLocation {
	if (docked.has(system)) return "docked"
	const owner = state.galaxy.systemOwner[system]!
	if (owner === empire) return "friendly"
	if (owner >= 0 && COMBAT.hostile({ state, a: empire, b: owner })) return "hostile"
	return "neutral"
}

function logisticUpkeep({ state, empire }: LogisticParams): number {
	const docked = colonySystems({ state, empire })
	const mult = 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["logistic-upkeep"] ?? 0)
	let total = 0
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire !== empire) continue
		const location = LOCATION_MULT[locationOf({ state, empire, system: fleet.system, colonySystems: docked })]
		for (const ship of fleet.ships) total += (HULL_LOGISTIC_UPKEEP[ship.kind] ?? 0) * location
	}
	return total * Math.max(0, mult)
}

function month({ state }: StepParams): void {
	state.stockpiles.forEach((stock, empire) => {
		stock.logisticUpkeep.trade = logisticUpkeep({ state, empire })
	})
}

function deficitSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" || !state.stockpiles[scope.empire]?.deficits.trade) return {}
	return { "job-output:worker": DEFICIT_WORKER_OUTPUT, "empire-size": DEFICIT_EMPIRE_SIZE }
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Trade deficit", source: deficitSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const TRADE = { TRADE_CAP, registration, split, logisticUpkeep }
