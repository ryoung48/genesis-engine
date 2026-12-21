import type { AtomsParams, FlagParams, OfferRef, Parts, RollParams, TimedParams, WeightParams } from "@/model/starreach/actors/caravaneers/deals/types"
import type { CaravanIndex, CaravanOffer, EmpireRef, StateRef } from "@/model/starreach/actors/caravaneers/types"
import { COLONY } from "@/model/starreach/colonies"
import { DESIGNER } from "@/model/starreach/designs"
import type { ResourceId } from "@/model/starreach/economy/types"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { CaravanAtom, CaravanCondition, CaravanDealRow, CaravanOption, CaravanRule, HullId } from "@/model/starreach/tables/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"

const TABLE = TABLES.caravaneers()
const C = TABLE.constants[0]
const FLEET_ROWS = new Map(TABLE.fleets.map((row) => [row.id, row]))
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const SHIP_HULLS: Record<string, HullId> = { "caravaneer-cruiser": "cruiser", "caravaneer-destroyer": "destroyer", "caravaneer-schooner": "corvette" }
const BOOST_PREFIX = "fleet1"

function kindOf({ state, empire }: EmpireRef): "hive" | "machine" | undefined {
	return GESTALT.gestaltKind({ kind: state.empireTypes[empire]!.kind })
}

function flagged({ state, empire, flag }: FlagParams): boolean {
	return state.actors.caravaneers.flags.some((entry) => entry.empire === empire && entry.flag === flag)
}

function timed({ state, empire, modifier }: Pick<TimedParams, "state" | "empire" | "modifier">): boolean {
	return state.actors.caravaneers.timed.some((entry) => entry.empire === empire && entry.modifier === modifier && entry.until > state.day)
}

function holds({ state, empire, condition }: EmpireRef & { condition: CaravanCondition }): boolean {
	if (condition.kind === "gestalt") return (kindOf({ state, empire }) !== undefined) === condition.value
	if (condition.kind === "machine") return (kindOf({ state, empire }) === "machine") === condition.value
	if (condition.kind === "hive") return (kindOf({ state, empire }) === "hive") === condition.value
	if (condition.kind === "servitor") return condition.value === false
	if (condition.kind === "regular") return (kindOf({ state, empire }) === undefined) === condition.value
	if (condition.kind === "modifier") return timed({ state, empire, modifier: condition.name }) === condition.value
	if (condition.kind === "flag") return flagged({ state, empire, flag: condition.name }) === condition.value
	if (condition.kind === "tech") return state.techs[empire]!.includes(condition.name) === condition.value
	if (condition.kind === "ship") return condition.value === false
	if (condition.kind !== "yearsBelow") return false
	return state.day / PROGRESSION.DAYS_PER_YEAR < condition.value
}

function weight({ state, empire, base, rules }: WeightParams): number {
	let total = base
	for (const rule of rules as readonly CaravanRule[]) {
		if (!rule.needs.every((condition) => holds({ state, empire, condition }))) continue
		if (rule.zero === true) return 0
		if (rule.add !== undefined) total += rule.add
		if (rule.mult !== undefined) total *= rule.mult
	}
	return total
}

function sumAtoms({ atoms }: { atoms: readonly CaravanAtom[] }): Record<string, number> {
	const sum: Record<string, number> = {}
	for (const atom of atoms) if (atom.kind === "resource") sum[atom.resource] = (sum[atom.resource] ?? 0) + atom.amount
	return sum
}

function pops({ state, empire }: EmpireRef): number {
	let total = 0
	for (const colony of state.colonies) if (colony.empire === empire) total += COLONY.totalPops({ groups: colony.groups })
	return total
}

function affordable({ state, empire, atoms }: AtomsParams): boolean {
	const stock = state.stockpiles[empire]!.resources
	for (const [resource, amount] of Object.entries(sumAtoms({ atoms }))) if (amount < 0 && stock[resource as ResourceId] < -amount) return false
	for (const atom of atoms) if (atom.kind === "kill-pops" && pops({ state, empire }) < (atom.count + 1) * POPS_PER_JOB) return false
	return true
}

function pick<T extends { weight: number }>({ state, options }: { state: StateRef["state"]; options: T[] }): T | undefined {
	const rng = STATE.rng({ state })
	return options.length === 0 ? undefined : rng.weightedChoice(options.map((entry) => ({ v: entry, w: entry.weight })))
}

function rollFleetOne({ state, empire }: EmpireRef): Pick<CaravanOffer, "deal" | "cost" | "product"> | undefined {
	const row = FLEET_ROWS.get(1)!
	const weigh = (option: CaravanOption): { option: CaravanOption; weight: number } => ({ option, weight: weight({ state, empire, base: option.weight, rules: option.rules ?? [] }) })
	const cost = pick({ state, options: (row.costs ?? []).map(weigh).filter((entry) => entry.weight > 0) })
	const product = pick({ state, options: (row.products ?? []).map(weigh).filter((entry) => entry.weight > 0) })
	if (cost === undefined || product === undefined) return undefined
	return { deal: `${BOOST_PREFIX}`, cost: cost.option.id, product: product.option.id }
}

function rollDeal({ state, empire, fleet }: RollParams): Pick<CaravanOffer, "deal" | "cost" | "product"> | undefined {
	if (fleet === 1) return rollFleetOne({ state, empire })
	const deals = (FLEET_ROWS.get(fleet)?.deals ?? []).map((deal) => ({ deal, weight: weight({ state, empire, base: deal.weight, rules: deal.rules }) })).filter((entry) => entry.weight > 0)
	const chosen = pick({ state, options: deals })?.deal
	if (chosen === undefined) return undefined
	const cost = pick({ state, options: (chosen.costs ?? []).map((part) => ({ part, weight: part.weight })) })
	const product = pick({ state, options: (chosen.products ?? []).map((part) => ({ part, weight: part.weight })) })
	if (chosen.variants !== undefined) return { deal: chosen.id, cost: "variant", product: "variant" }
	return cost === undefined || product === undefined ? undefined : { deal: chosen.id, cost: cost.part.id, product: product.part.id }
}

function partsOf({ state, offer }: OfferRef): Parts {
	const row = FLEET_ROWS.get(offer.fleet)!
	if (offer.fleet === 1) {
		return { cost: row.costs!.find((entry) => entry.id === offer.cost)!.atoms, product: row.products!.find((entry) => entry.id === offer.product)!.atoms }
	}
	const deal = row.deals!.find((entry) => entry.id === offer.deal) as CaravanDealRow
	if (deal.variants !== undefined) {
		const year = state.day / PROGRESSION.DAYS_PER_YEAR
		const variant = deal.variants.find((entry) => year >= entry.fromYear && (entry.toYear === null || year <= entry.toYear + 1))!
		return { cost: variant.cost, product: variant.product }
	}
	return { cost: deal.costs!.find((entry) => entry.id === offer.cost)!.atoms, product: deal.products!.find((entry) => entry.id === offer.product)!.atoms }
}

function allowed({ state, offer }: OfferRef): boolean {
	return affordable({ state, empire: offer.empire, atoms: partsOf({ state, offer }).cost })
}

function setFlag({ state, empire, flag }: FlagParams): void {
	if (!flagged({ state, empire, flag })) state.actors.caravaneers.flags.push({ empire, flag })
}

function addTimed({ state, empire, modifier, days }: TimedParams): void {
	const found = state.actors.caravaneers.timed.find((entry) => entry.empire === empire && entry.modifier === modifier)
	if (found === undefined) state.actors.caravaneers.timed.push({ empire, modifier, until: state.day + days })
	else found.until = Math.max(found.until, state.day) + days
	MODIFIERS.invalidate()
}

function designFor({ state, empire, hull }: EmpireRef & { hull: HullId }): number {
	return DESIGNER.current({ state, empire, hull })?.id ?? DESIGNER.fixed({ state, empire, hull, stats: {} })
}

function spawnShip({ state, empire, design }: EmpireRef & { design: string }): void {
	const hull = SHIP_HULLS[design]!
	const home = state.galaxy.homes[empire]!
	const ship = SHIPS.create({ state, empire, kind: hull, design: designFor({ state, empire, hull }) })
	FLEETS.spawn({ state, empire, system: home, role: "military", ships: [ship] })
	SHIPS.refreshUpkeep({ state, empire })
}

function killPops({ state, empire, count }: EmpireRef & { count: number }): void {
	let left = count * POPS_PER_JOB
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const group of [...colony.groups].sort((a, b) => b.count - a.count)) {
			const taken = Math.min(group.count, left)
			group.count -= taken
			left -= taken
			if (left <= 0) return
		}
	}
}

function apply({ state, empire, atom }: EmpireRef & { atom: CaravanAtom }): void {
	const stock = state.stockpiles[empire]!.resources
	if (atom.kind === "resource") stock[atom.resource as ResourceId] = Math.max(0, stock[atom.resource as ResourceId] + atom.amount)
	else if (atom.kind === "modifier") addTimed({ state, empire, modifier: atom.name, days: atom.days })
	else if (atom.kind === "tech") {
		if (!state.techs[empire]!.includes(atom.tech)) state.techs[empire]!.push(atom.tech)
		MODIFIERS.invalidate()
	} else if (atom.kind === "flag") setFlag({ state, empire, flag: atom.name })
	else if (atom.kind === "kill-pops") killPops({ state, empire, count: atom.count })
	else spawnShip({ state, empire, design: atom.design })
}

function execute({ state, offer }: OfferRef): void {
	const { cost, product } = partsOf({ state, offer })
	for (const atom of [...cost, ...product]) apply({ state, empire: offer.empire, atom })
	state.actors.caravaneers.stats.deals += 1
}

function offerOf({ state, empire, fleet }: RollParams): CaravanOffer | undefined {
	return state.actors.caravaneers.offers.find((entry) => entry.empire === empire && entry.fleet === fleet && entry.until > state.day)
}

function generate({ state, empire, fleet }: RollParams): CaravanOffer | undefined {
	const rolled = rollDeal({ state, empire, fleet })
	if (rolled === undefined) return undefined
	const offer: CaravanOffer = { empire, fleet: fleet as CaravanIndex, ...rolled, until: state.day + C.dealDecayDays, handled: false }
	state.actors.caravaneers.offers.push(offer)
	return offer
}

function expire({ state }: StateRef): void {
	const { caravaneers } = state.actors
	caravaneers.offers = caravaneers.offers.filter((entry) => entry.until > state.day)
	const kept = caravaneers.timed.filter((entry) => entry.until > state.day)
	if (kept.length !== caravaneers.timed.length) {
		caravaneers.timed = kept
		MODIFIERS.invalidate()
	}
}

export const CARAVAN_DEALS = { designFor, generate, offerOf, allowed, execute, expire, flagged, setFlag, addTimed, timed, rollDeal, partsOf }
