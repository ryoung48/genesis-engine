import { DESIGNER } from "@/model/starreach/designs"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { ResourceId, ResourceStock } from "@/model/starreach/economy/types"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_EFFECTS } from "@/model/starreach/starbases/effects"
import type {
	BaseFlowParams,
	ConditionalParams,
	CrewParams,
	FlowsParams,
	PlatformFlowParams,
	ScaleAddParams,
} from "@/model/starreach/starbases/income/types"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records" // M33
import type { EmpireParams } from "@/model/starreach/starbases/records/types"
import { TABLES } from "@/model/starreach/tables"

const OUTPOST_UPKEEP_ENERGY = TABLES.economy().constants[0]!.outpostUpkeepEnergy

function scaleAdd({ flows, amounts, scale }: ScaleAddParams): void {
	for (const [resource, amount] of Object.entries(amounts)) {
		if (resource in flows) flows[resource as ResourceId] += amount * scale
	}
}

function upkeepMult({ state, empire }: EmpireParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const penalty = STARBASE_RECORDS.over({ state, empire }) * STARBASE_CATALOG.CONSTANTS.overCapacityUpkeepMult
	return Math.max(0, 1 + penalty + (mods["starbase-upkeep"] ?? 0))
}

function crewDiscount({ state, flows, starbase }: CrewParams): void {
	const discount = starbase.buildings
		.map((id) => STARBASE_CATALOG.building({ id })!.orbitUpkeepMult)
		.reduce((sum, value) => sum - value, 0)
	if (discount <= 0) return
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire !== starbase.empire || fleet.system !== starbase.system || fleet.travelLeft > 0) continue
		for (const ship of fleet.ships) {
			const upkeep = SHIPS.upkeepOf({ state, empire: fleet.empire, ship })
			flows.energy += upkeep.energy * discount
			flows.alloys += upkeep.alloys * discount
		}
	}
}

function conditional({ state, flows, starbase, rows }: ConditionalParams): void {
	for (const row of rows) {
		if (STARBASE_EFFECTS.holds({ state, empire: starbase.empire, predicate: row.when })) scaleAdd({ flows, amounts: row.produces, scale: 1 })
	}
}

function itemFlows({ state, flows, starbase, mult }: BaseFlowParams): void {
	for (const id of starbase.modules) {
		const row = STARBASE_CATALOG.module({ id })!
		scaleAdd({ flows, amounts: row.upkeep, scale: -mult })
		scaleAdd({ flows, amounts: row.produces, scale: 1 })
		conditional({ state, flows, starbase, rows: row.conditionalProduces })
		for (const building of starbase.buildings) {
			for (const boost of STARBASE_CATALOG.building({ id: building })!.boosts) {
				if (boost.module === id) scaleAdd({ flows, amounts: boost.produces, scale: 1 })
			}
		}
	}
	for (const id of starbase.buildings) {
		const row = STARBASE_CATALOG.building({ id })!
		scaleAdd({ flows, amounts: row.upkeep, scale: -mult })
		scaleAdd({ flows, amounts: row.produces, scale: 1 })
		conditional({ state, flows, starbase, rows: row.conditionalProduces })
		const star = state.worlds.systems.starClass[starbase.system]!
		for (const output of row.starOutputs) {
			if (output.stars.includes(star) && STARBASE_EFFECTS.holds({ state, empire: starbase.empire, predicate: output.when })) {
				scaleAdd({ flows, amounts: output.produces, scale: output.amount })
			}
		}
	}
	crewDiscount({ state, flows, starbase })
}

function baseFlows(params: BaseFlowParams): void {
	params.flows.energy += OUTPOST_UPKEEP_ENERGY - STARBASE_CATALOG.levelOf({ starbase: params.starbase }).upkeepEnergy * params.mult
	itemFlows(params)
}

function ringFlows(params: BaseFlowParams): void { // M33 the outpost keeps its own upkeep; the ring adds its tier upkeep
	params.flows.energy -= STARBASE_CATALOG.levelOf({ starbase: params.starbase }).upkeepEnergy * params.mult
	itemFlows(params)
}

function platformFlows({ state, flows, starbase, scale }: PlatformFlowParams): void {
	const design = DESIGNER.current({ state, empire: starbase.empire, hull: "corvette" })
	if (design === undefined || starbase.platforms === 0) return
	const factor = starbase.platforms * (1 + STARBASE_CATALOG.PLATFORM.upkeepMult) * scale
	flows.energy -= design.stats.upkeepEnergy * factor
	flows.alloys -= design.stats.upkeepAlloys * factor
}

function flows({ state, empire, naval }: FlowsParams): ResourceStock {
	const total = RESOURCE_STOCK.zero()
	const mult = upkeepMult({ state, empire })
	for (const starbase of STARBASE_RECORDS.ofEmpire({ state, empire })) {
		if (starbase.level > 0) baseFlows({ state, flows: total, starbase, mult })
		platformFlows({ state, flows: total, starbase, scale: naval })
	}
	for (const ring of RING_RECORDS.ofEmpire({ state, empire })) ringFlows({ state, flows: total, starbase: ring, mult }) // M33
	return total
}

function refresh({ state, empire }: EmpireParams): void {
	const stock = state.stockpiles[empire]!
	const naval = NAVAL.multiplier({ state, empire })
	stock.navalUpkeepMult = naval
	stock.starbaseIncome = flows({ state, empire, naval })
}

export const STARBASE_INCOME = { upkeepMult, flows, refresh }
