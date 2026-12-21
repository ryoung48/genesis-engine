import { COLONY } from "@/model/starreach/colonies"
import type { PowerWeightRef, WeightBreakdown, WeightRef } from "@/model/starreach/diplomacy/community/weight/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import type { ResourceId } from "@/model/starreach/economy/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TREE } from "@/model/starreach/research/tree"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.community().constants[0]
const PRICES = TABLES.market().resources.map((row) => ({ resource: row.id as ResourceId, price: row.marketPrice / row.marketAmount }))

function economic({ state, empire }: WeightRef): number {
	const { net, spent } = state.stockpiles[empire]!
	return PRICES.reduce((total, { resource, price }) => total + Math.max(0, net[resource] + spent[resource]) * price, 0)
}

function tech({ state, empire }: WeightRef): number {
	let cost = 0
	for (const id of state.techs[empire]!) cost += TREE.tech({ id })?.cost ?? 0
	return CONSTANTS.techBasePower + cost / CONSTANTS.techPowerCostDiv
}

function pops({ state, empire }: WeightRef): number {
	let total = 0
	for (const colony of state.colonies) if (colony.empire === empire) total += COLONY.totalPops({ groups: colony.groups })
	return total
}

function popWeight({ state, empire }: WeightRef): number {
	const gestalt = EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! })
	let total = 0
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		const mood = gestalt ? CONSTANTS.diplomacyWeightGestaltWeight : CONSTANTS.diplomacyWeightPopHappiness * colony.stability.happiness
		total += (COLONY.totalPops({ groups: colony.groups }) / CONSTANTS.weightPopUnit) * (CONSTANTS.diplomacyWeightPopBase + mood)
	}
	return total
}

function fleet({ state, empire }: WeightRef): number {
	return state.relations.strength[empire]!
}

function breakdown({ state, empire }: WeightRef): WeightBreakdown {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const economy = economic({ state, empire }) * CONSTANTS.diplomacyWeightEconomyFactor * Math.max(0, 1 + (mods["diplomatic-weight:economy"] ?? 0))
	const techTerm = tech({ state, empire }) * CONSTANTS.diplomacyWeightTechnologyFactor * Math.max(0, 1 + (mods["diplomatic-weight:technology"] ?? 0))
	const fleetTerm = fleet({ state, empire }) * CONSTANTS.diplomacyWeightNavalFactor * Math.max(0, 1 + (mods["diplomatic-weight:fleet"] ?? 0))
	const popTerm = popWeight({ state, empire })
	const scale = Math.max(0, 1 + (mods["diplomatic-weight"] ?? 0))
	return { economy, tech: techTerm, fleet: fleetTerm, pops: popTerm, total: (economy + techTerm + fleetTerm + popTerm) * scale }
}

function of({ state, empire }: WeightRef): number {
	return breakdown({ state, empire }).total
}

function byPower({ state, empire, power }: PowerWeightRef): number {
	switch (power) {
		case "economy":
			return economic({ state, empire })
		case "tech":
			return tech({ state, empire })
		case "fleet":
			return fleet({ state, empire })
		case "diplomatic-weight":
			return of({ state, empire })
	}
}

export const DIPLOMATIC_WEIGHT = { economic, tech, pops, fleet, breakdown, of, byPower }
