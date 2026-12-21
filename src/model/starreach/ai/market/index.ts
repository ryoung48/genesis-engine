import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_ECONOMY } from "@/model/starreach/ai/economy"
import type { EmpireParams, FitParams, HoldingParams, HoldingResourceParams, SurplusParams, Want } from "@/model/starreach/ai/market/types"
import { COMMANDS } from "@/model/starreach/commands"
import { NOMAD_ORDERS } from "@/model/starreach/nomads/orders"
import { NOMAD_RESERVES } from "@/model/starreach/nomads/reserves"
import { NOMADS } from "@/model/starreach/nomads"
import { MARKET } from "@/model/starreach/market"
import type { MarketResource } from "@/model/starreach/market/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.market()
const CONSTANTS = TABLE.constants[0]
const WANTS = new Map(TABLE.resources.map((row) => [row.id, row.aiWants]))
const CAPS = TABLES.economy().constants[0].stockpileCaps
const FIT_ROUNDS = 6
const FIT_MARGIN = 0.98

function listedResources({ state, empire }: EmpireParams): MarketResource[] {
	return MARKET.RESOURCES.filter((resource) => MARKET.listed({ state, empire, resource })) as MarketResource[]
}

function wants({ state, empire }: EmpireParams): Want[] {
	const stock = state.stockpiles[empire]!
	const filling = stock.resources.trade >= CONSTANTS.aiMarketSellStockpileFulfillment * CAPS.trade!
	const found: Want[] = []
	for (const resource of listedResources({ state, empire })) {
		const net = stock.net[resource]
		const have = stock.resources[resource]
		if (net >= 0) continue
		if (have < CONSTANTS.aiMarketBuyMonthsOfCover * -net) found.push({ resource, amount: AI_ECONOMY.AI_DEFICIT_HORIZON_MONTHS * -net - have })
		else if (filling) {
			const target = Math.min(CONSTANTS.aiMarketSurplusMonthsOfCover * -net, CONSTANTS.aiMarketSurplusBuyFulfillment * CAPS[resource]!)
			if (target > have) found.push({ resource, amount: target - have })
		}
	}
	if (found.length === 0 && MARKET.listed({ state, empire, resource: "minerals" })) {
		const shortfall = AI_ECONOMY.mineralShortfall({ state, empire })
		if (shortfall > 0 && !found.some((want) => want.resource === "minerals")) found.push({ resource: "minerals", amount: shortfall })
	}
	const floor = NOMAD_ORDERS.upgradeFloor({ state, empire })
	if (floor > stock.resources.alloys && MARKET.listed({ state, empire, resource: "alloys" })) found.push({ resource: "alloys", amount: floor - stock.resources.alloys }) // nomad arkship upgrade floor, ai_budget/01_alloys_budget.txt
	if (NOMADS.isNomad({ state, empire }) && NOMAD_RESERVES.share({ state, empire }) < CONSTANTS.aiMarketReserveBuyFulfillment) { // defines:2763-2769 Operational Reserves are bought below 25% of capacity back up to 50%
		const reserve = stock.net.minerals <= stock.net.energy ? "minerals" : "energy"
		const missing = CONSTANTS.aiMarketReserveTargetFulfillment * NOMAD_RESERVES.capacity({ state, empire }) - NOMAD_RESERVES.level({ state, empire })
		if (MARKET.listed({ state, empire, resource: reserve }) && !found.some((want) => want.resource === reserve)) found.push({ resource: reserve, amount: missing })
	}
	return found
}

function holding({ state, empire, resource }: HoldingResourceParams): number {
	const net = state.stockpiles[empire]!.net[resource]
	return Math.max(WANTS.get(resource)!, CONSTANTS.aiMarketSurplusMonthsOfCover * Math.max(0, net))
}

function full({ stock, resource }: HoldingParams): boolean {
	const net = stock.net[resource]
	const room = CAPS[resource]! - stock.resources[resource]
	return stock.resources[resource] >= CONSTANTS.aiMarketSellStockpileFulfillment * CAPS[resource]! || (net > 0 && room <= CONSTANTS.aiMarketSellMonthsToFull * net)
}

function surpluses({ state, empire, bought, poor }: SurplusParams): Want[] {
	const stock = state.stockpiles[empire]!
	const found: Want[] = []
	for (const resource of listedResources({ state, empire })) {
		const have = stock.resources[resource]
		if (bought.has(resource)) continue
		const reserveFull = NOMADS.isNomad({ state, empire }) && (resource === "energy" || resource === "minerals") ? NOMAD_RESERVES.share({ state, empire }) >= CONSTANTS.aiMarketSellStockpileFulfillment : full({ stock, resource })
		const excess = reserveFull ? have : poor && stock.net[resource] > 0 ? have - holding({ state, empire, resource }) : 0
		const amount = Math.floor(Math.min(excess, CONSTANTS.aiMarketSellMaxStockpileShare * have, MARKET.limit({ resource })))
		if (amount > 0) found.push({ resource, amount })
	}
	return found
}

function fit({ state, empire, resource, amount }: FitParams): number {
	const trade = state.stockpiles[empire]!.resources.trade
	let units = Math.min(amount, MARKET.limit({ resource }))
	for (let round = 0; round < FIT_ROUNDS && units >= 1; round++) {
		const { total } = MARKET.quote({ state, empire, resource, amount: Math.floor(units), direction: "buy" })
		if (total <= trade) return Math.floor(units)
		units *= (trade / total) * FIT_MARGIN
	}
	return 0
}

function tradeFor({ state, empire }: EmpireParams): void {
	const buys = wants({ state, empire })
	const stock = state.stockpiles[empire]!
	const needed = buys.reduce((sum, want) => sum + MARKET.quote({ state, empire, resource: want.resource, amount: Math.min(want.amount, MARKET.limit(want)), direction: "buy" }).total, 0)
	const poor = stock.resources.trade < CONSTANTS.aiMinCurrencyToSell || stock.resources.trade < needed
	for (const sale of surpluses({ state, empire, bought: new Set(buys.map((want) => want.resource)), poor })) {
		COMMANDS.apply({ state, command: { kind: "market-trade", empire, resource: sale.resource, amount: sale.amount, direction: "sell" } })
	}
	for (const want of buys) {
		const amount = fit({ state, empire, ...want })
		if (amount > 0) COMMANDS.apply({ state, command: { kind: "market-trade", empire, resource: want.resource, amount, direction: "buy" } })
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		tradeFor({ state, empire })
	}
}

export const AI_MARKET = { step }
