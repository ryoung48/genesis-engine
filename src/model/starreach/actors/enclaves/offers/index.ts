import type { EnclaveRejection, StateRef } from "@/model/starreach/actors/enclaves/types"
import type { AvailableRef, DealRowRef, EmpireRef, IdRef, OfferRef, PairRef, RowRef, TypeRef } from "@/model/starreach/actors/enclaves/offers/types"
import { BYPASSES } from "@/model/starreach/actors/bypasses"
import { COLONY } from "@/model/starreach/colonies"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import type { ResourceId } from "@/model/starreach/economy/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { RESEARCH } from "@/model/starreach/research"
import { RNG } from "@/model/shared/random/rng"
import { SITUATION } from "@/model/starreach/situations"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { EnclaveOfferRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.enclaves()
const ROWS = new Map(TABLE.offers.map((row) => [row.id, row]))
const EFFECTS = new Map(TABLE.offers.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const YEARLY_TRUST_MONTH = 3
const PSIONIC_THEORY = "psionic-theory" // M46
const PSIONIC_THEORY_PROGRESS = 0.25 // M46: shroud_events.txt:14707-14710
const DIVINATIONS = ["divination-locus", "divination-visitors"] // M46: enclave.4100, overlord_enclaves_events.txt:7617-7655
const DIVINATION_RECENT_FACTOR = 0.2 // M46: enclave.4100 `factor = 0.2` when the same divination ran in the last 20 years
const DIVINATION_RECENT_YEARS = 20

function row({ id }: IdRef): EnclaveOfferRow | undefined {
	return ROWS.get(id)
}

function ofType({ type }: TypeRef): EnclaveOfferRow[] {
	return TABLE.offers.filter((entry) => entry.enclave === type)
}

function cost({ state, empire, row: offer }: RowRef): number {
	let pops = 0
	for (const colony of state.colonies) if (colony.empire === empire) pops += COLONY.totalPops({ groups: colony.groups })
	return offer.costTiers.filter((tier) => tier.minPops <= pops).at(-1)!.cost
}

function active({ state, empire, row: offer }: RowRef): boolean {
	return state.actors.enclaves.deals.some((deal) => deal.empire === empire && deal.offer === offer.id && deal.until > state.day)
}

function trading({ state, empire, enclave }: PairRef): boolean {
	return state.actors.enclaves.deals.some((deal) => deal.empire === empire && deal.enclave === enclave && deal.until > state.day && ROWS.get(deal.offer)!.flows.length > 0)
}

function energyDrain({ row: offer }: OfferRef): number {
	return -offer.flows.filter((flow) => flow.resource === "energy").reduce((total, flow) => total + flow.perMonth, 0)
}

function committedDrain({ state, empire }: EmpireRef): number {
	return state.actors.enclaves.deals.filter((deal) => deal.empire === empire && deal.until > state.day).reduce((total, deal) => total + energyDrain({ row: ROWS.get(deal.offer)! }), 0)
}

function check({ state, empire, enclave, row: offer }: RowRef): EnclaveRejection | null {
	if (offer.effect === "psionic-theory" && state.techs[empire]!.includes(PSIONIC_THEORY)) return "offer-active" // M46: shroud.5350 refuses once tech_psionic_theory is held (shroud_events.txt:14682-14689)
	if (active({ state, empire, enclave, row: offer }) || (offer.exclusive && trading({ state, empire, enclave }))) return "offer-active"
	if (TRUST.of({ state, holder: enclave, target: empire }) < offer.minTrust) return "low-trust"
	return state.stockpiles[empire]!.resources[offer.resource as ResourceId] >= cost({ state, empire, enclave, row: offer }) ? null : "unaffordable"
}

function available({ state, empire, enclave, type }: AvailableRef): EnclaveOfferRow[] {
	return ofType({ type }).filter((offer) => check({ state, empire, enclave, row: offer }) === null)
}

function buy({ state, empire, enclave, row: offer }: RowRef): void {
	const price = cost({ state, empire, enclave, row: offer })
	state.stockpiles[empire]!.resources[offer.resource as ResourceId] -= price
	state.stockpiles[enclave]!.resources[offer.resource as ResourceId] += price
	TRUST.add({ state, holder: enclave, target: empire, amount: offer.trustGain })
	state.actors.enclaves.deals.push({ empire, enclave, offer: offer.id, until: state.day + offer.days })
	if (offer.effect === "psionic-theory") RESEARCH.bank({ state, empire, tech: PSIONIC_THEORY, fraction: PSIONIC_THEORY_PROGRESS }) // M46
	else if (offer.effect === "divination") divine({ state, empire }) // M46
	else if (offer.effect === "shroud-beacon") BYPASSES.connect({ state, kind: "tunnel", a: state.galaxy.homes[empire]!, b: state.galaxy.homes[enclave]! }) // M46
}

function divine({ state, empire }: EmpireRef): void { // M46
	const recent = (type: string): boolean => state.situations.records.some((record) => record.type === type && record.empire === empire && state.day - record.start < DIVINATION_RECENT_YEARS * PROGRESSION.DAYS_PER_YEAR) || state.situations.active.some((entry) => entry.type === type && entry.empire === empire)
	const weights = DIVINATIONS.map((type) => (recent(type) ? DIVINATION_RECENT_FACTOR : 1))
	const roll = RNG.createStringRng({ seed: `${state.seed}:divination:${empire}:${state.day}` }).random() * (weights[0]! + weights[1]!)
	SITUATION.start({ state, type: roll < weights[0]! ? DIVINATIONS[0]! : DIVINATIONS[1]!, empire, target: -1 })
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const sum: Record<string, number> = {}
	for (const deal of state.actors.enclaves.deals) {
		if (deal.empire !== scope.empire || deal.until <= state.day) continue
		for (const [key, value] of Object.entries(EFFECTS.get(deal.offer) ?? {})) sum[key] = (sum[key] ?? 0) + value
	}
	return sum as ModifierSet
}

function settleFlows({ state, deal, row: offer }: DealRowRef): void {
	const stock = state.stockpiles[deal.empire]!.resources
	for (const flow of offer.flows) stock[flow.resource as ResourceId] = Math.max(0, stock[flow.resource as ResourceId] + flow.perMonth)
	if (offer.yearlyTrust > 0 && Math.floor((state.day % PROGRESSION.DAYS_PER_YEAR) / DAYS_PER_MONTH) === YEARLY_TRUST_MONTH) {
		TRUST.add({ state, holder: deal.enclave, target: deal.empire, amount: offer.yearlyTrust })
	}
}

function month({ state }: StateRef): void {
	const { enclaves } = state.actors
	const kept = enclaves.deals.filter((deal) => deal.until > state.day)
	for (const deal of kept) settleFlows({ state, deal, row: ROWS.get(deal.offer)! })
	if (kept.length === enclaves.deals.length) return
	enclaves.deals = kept
	MODIFIERS.invalidate()
}

export const ENCLAVE_OFFERS = { row, ofType, cost, active, trading, energyDrain, committedDrain, check, available, buy, modifierSource, month }
