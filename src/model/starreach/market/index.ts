import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type {
	EmpireRef,
	FluctuationsParams,
	MarketLedger,
	MarketParams,
	MarketResult,
	MarketState,
	MarketVenue,
	PriceParams,
	PricesParams,
	Quote,
	QuoteParams,
	RelaxParams,
	ResourceRef,
	StateRef,
} from "@/model/starreach/market/types"
import { TABLES } from "@/model/starreach/tables"
import { TRADE } from "@/model/starreach/trade"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.market()
const CONSTANTS = TABLE.constants[0]
const ROWS = new Map(TABLE.resources.map((row) => [row.id, row]))
const RESOURCES = TABLE.resources.map((row) => row.id)
const MARKET_FOUNDING_YEARS = 20
const MARKET_RESOLUTION = "galactic-market-form"
const BARRED_CIVICS = new Set(["fanatic-purifiers", "hive-devouring-swarm", "machine-terminator"])
const DAYS_PER_MONTH = 30

function empty(): Record<string, number> {
	return Object.fromEntries(RESOURCES.map((resource) => [resource, 0]))
}

function emptyLedger(): MarketLedger {
	return { trades: 0, bought: {}, sold: {}, spent: 0, earned: 0 }
}

function founded({ state }: StateRef): boolean {
	return state.day >= MARKET_FOUNDING_YEARS * PROGRESSION.DAYS_PER_YEAR || COMMUNITY.resolutionActive({ state, id: MARKET_RESOLUTION })
}

function venue({ state, empire }: EmpireRef): MarketVenue {
	const civics = state.governments[empire]?.civics ?? []
	return founded({ state }) && !civics.some((civic) => BARRED_CIVICS.has(civic)) ? "galactic" : "internal"
}

function fluctuationsOf({ state, empire }: EmpireRef): FluctuationsParams {
	const where = venue({ state, empire })
	return { venue: where, fluctuations: where === "galactic" ? state.market.galactic : state.market.internal[empire]! }
}

function listed({ state, empire, resource }: ResourceRef): boolean {
	const entry = ROWS.get(resource)
	if (entry === undefined) return false
	return entry.internal || (venue({ state, empire }) === "galactic" && state.market.listed.includes(resource))
}

function limit({ resource }: { resource: string }): number {
	return CONSTANTS.marketMaxBaseAmounts * ROWS.get(resource)!.marketAmount
}

function fee({ state, empire }: EmpireRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return Math.max(CONSTANTS.marketTradeFeeMin, CONSTANTS.marketTradeFeeBase + (mods["trade-fee"] ?? 0))
}

function unitPrice({ base, fluctuation }: PriceParams): number {
	return base * (1 + fluctuation / 100)
}

function baseUnitPrice({ resource }: { resource: string }): number {
	const entry = ROWS.get(resource)!
	return entry.marketPrice / entry.marketAmount
}

function basePrice({ resource }: { resource: string }): number {
	return ROWS.has(resource) ? baseUnitPrice({ resource }) : 0
}

function quote({ state, empire, resource, amount, direction }: QuoteParams): Quote {
	const entry = ROWS.get(resource)!
	const { venue: where, fluctuations } = fluctuationsOf({ state, empire })
	const mult = where === "internal" ? CONSTANTS.internalMarketFluctuationMult : 1
	const sign = direction === "buy" ? 1 : -1
	const base = baseUnitPrice({ resource })
	let fluctuation = fluctuations[resource]!
	let gross = 0
	for (let left = amount; left > 0; left -= entry.marketAmount) {
		const units = Math.min(entry.marketAmount, left)
		gross += units * unitPrice({ base, fluctuation })
		const step = fluctuation > 0 ? CONSTANTS.marketFluctuationAboveBasePrice : CONSTANTS.marketFluctuationBelowBasePrice
		fluctuation += sign * step * mult * (units / entry.marketAmount)
		fluctuation = Math.min(CONSTANTS.marketMaxFluctuationFromBasePrice, Math.max(CONSTANTS.marketMinFluctuationFromBasePrice, fluctuation))
	}
	const rate = fee({ state, empire })
	return { units: amount, gross, total: gross * (direction === "buy" ? 1 + rate : 1 - rate), fluctuationAfter: fluctuation }
}

function prices({ state, empire }: PricesParams): Record<string, number> {
	const { fluctuations } = fluctuationsOf({ state, empire })
	return Object.fromEntries(RESOURCES.map((resource) => [resource, unitPrice({ base: baseUnitPrice({ resource }), fluctuation: fluctuations[resource]! })]))
}

function validate({ state, command }: MarketParams): MarketResult {
	const { empire, resource, amount, direction } = command
	const stock = state.stockpiles[empire]
	if (stock === undefined || state.market.ledgers[empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const entry = ROWS.get(resource)
	if (entry === undefined) return { accepted: false, reason: "unknown-resource" }
	if (!listed({ state, empire, resource })) return { accepted: false, reason: "resource-unlisted" }
	if (!Number.isFinite(amount) || amount <= 0) return { accepted: false, reason: "invalid-amount" }
	if (amount > limit({ resource })) return { accepted: false, reason: "over-trade-limit" }
	if (direction === "sell") return stock.resources[resource] >= amount ? { accepted: true } : { accepted: false, reason: "stock-short" }
	const { total } = quote({ state, empire, resource, amount, direction })
	return stock.resources.trade >= total ? { accepted: true } : { accepted: false, reason: "trade-short" }
}

function apply({ state, command }: MarketParams): void {
	const { empire, resource, amount, direction } = command
	const stock = state.stockpiles[empire]!
	const ledger = state.market.ledgers[empire]!
	const { fluctuations } = fluctuationsOf({ state, empire })
	const result = quote({ state, empire, resource, amount, direction })
	fluctuations[resource] = result.fluctuationAfter
	ledger.trades += 1
	if (direction === "buy") {
		stock.resources.trade -= result.total
		stock.resources[resource as keyof typeof stock.resources] += amount
		ledger.bought[resource] = (ledger.bought[resource] ?? 0) + amount
		ledger.spent += result.total
		return
	}
	stock.resources[resource as keyof typeof stock.resources] -= amount
	stock.resources.trade = Math.min(TRADE.TRADE_CAP, stock.resources.trade + result.total)
	ledger.sold[resource] = (ledger.sold[resource] ?? 0) + amount
	ledger.earned += result.total
}

function relax({ fluctuation, venue: where }: RelaxParams): number {
	const days = CONSTANTS.marketDaysToBasePrice * (where === "internal" ? CONSTANTS.internalMarketDaysToBasePrice : 1)
	const share = DAYS_PER_MONTH / days
	const next =
		fluctuation > 0
			? Math.max(0, fluctuation - CONSTANTS.marketMaxFluctuationFromBasePrice * share)
			: Math.min(0, fluctuation - CONSTANTS.marketMinFluctuationFromBasePrice * share)
	return Math.abs(next) < CONSTANTS.marketFluctuationEpsilon ? 0 : next
}

function relaxAll({ fluctuations, venue: where }: FluctuationsParams): void {
	for (const resource of RESOURCES) fluctuations[resource] = relax({ fluctuation: fluctuations[resource]!, venue: where })
}

function month({ state }: StepParams): void {
	relaxAll({ fluctuations: state.market.galactic, venue: "galactic" })
	for (const fluctuations of state.market.internal) relaxAll({ fluctuations, venue: "internal" })
	for (const entry of TABLE.resources) {
		if (entry.internal || state.market.listed.includes(entry.id)) continue
		if (state.stockpiles.some((stock) => stock.net[entry.id as keyof typeof stock.net] > 0)) state.market.listed.push(entry.id)
	}
}

function seed({ state }: StepParams): void {
	const market: MarketState = {
		galactic: empty(),
		internal: state.species.map(empty),
		listed: [],
		ledgers: state.species.map(emptyLedger),
	}
	state.market = market
}

function addEmpire({ state }: StepParams): void {
	state.market.internal.push(empty())
	state.market.ledgers.push(emptyLedger())
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const MARKET = {
	addEmpire,
	basePrice,
	MARKET_FOUNDING_YEARS,
	RESOURCES,
	registration,
	validate,
	apply,
	quote,
	prices,
	venue,
	listed,
	fee,
	limit,
}
