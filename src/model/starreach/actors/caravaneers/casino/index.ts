import type { PackageParams, WalletRef } from "@/model/starreach/actors/caravaneers/casino/types"
import { CARAVAN_DEALS } from "@/model/starreach/actors/caravaneers/deals"
import type { CaravanRejection, CaravanWallet, EmpireRef, StateRef } from "@/model/starreach/actors/caravaneers/types"
import { GRANTS } from "@/model/starreach/grants"
import { RELIC } from "@/model/starreach/relics"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import type { CaravanIncomeGrant } from "@/model/starreach/tables/types"

const TABLE = TABLES.caravaneers()
const C = TABLE.constants[0]
const GALATRON = "galatron"
const TRADE_ROUTE = "ancient_trade_route"
const FOOD_BOX = "f"
const TRADE_ROUTE_BOX = "a"
const FOREVER_DAYS = 100000

function walletOf({ state, empire }: EmpireRef): CaravanWallet {
	const { wallets } = state.actors.caravaneers
	const found = wallets.find((entry) => entry.empire === empire)
	if (found !== undefined) return found
	const created: CaravanWallet = { empire, coinz: 0, boxes: 0, buying: false, boxCost: C.boxEnergyStart, boxReadyDay: 0 }
	wallets.push(created)
	return created
}

function buyPackage({ state, empire, package: index }: PackageParams): CaravanRejection | null {
	const row = C.coinzPackages[index]
	if (row === undefined) return "not-allowed"
	const stock = state.stockpiles[empire]!.resources
	if (stock.energy < row.energy) return "unaffordable"
	stock.energy -= row.energy
	walletOf({ state, empire }).coinz += row.coinz
	return null
}

function grant({ state, empire, income, flat }: EmpireRef & { income: CaravanIncomeGrant[]; flat: { resource: string; amount: number }[] }): void {
	GRANTS.apply({ state, empire, income, flat })
}

function spin({ state, empire }: EmpireRef): CaravanRejection | null {
	const wallet = walletOf({ state, empire })
	if (wallet.coinz < C.slotCost) return "unaffordable"
	wallet.coinz -= C.slotCost
	const rng = STATE.rng({ state })
	const outcome = rng.weightedChoice(TABLE.slots.map((row) => ({ v: row, w: row.weight })))!
	wallet.coinz += outcome.coinz
	grant({ state, empire, income: outcome.income, flat: outcome.flat })
	if (outcome.modifier !== "") CARAVAN_DEALS.addTimed({ state, empire, modifier: outcome.modifier, days: outcome.days })
	state.actors.caravaneers.stats.spins += 1
	return null
}

function pay({ state, empire, wallet }: WalletRef): CaravanRejection | null {
	const stock = state.stockpiles[empire]!.resources
	if (wallet.buying) {
		if (stock.energy < wallet.boxCost) return "unaffordable"
		stock.energy -= wallet.boxCost
		wallet.boxCost *= C.boxEnergyGrowth
		return null
	}
	if (state.day < wallet.boxReadyDay) return "box-cooldown"
	if (wallet.coinz < C.boxCost) return "unaffordable"
	wallet.coinz -= C.boxCost
	wallet.boxReadyDay = state.day + C.lootboxCooldownDays
	return null
}

function contents({ state, empire }: EmpireRef): string | null {
	const rng = STATE.rng({ state })
	const taken = state.actors.caravaneers.galatronOwner >= 0
	const odds = C.lootboxOdds
	const roll = rng.weightedChoice([
		{ v: "galatron", w: taken ? 0 : odds.galatron },
		{ v: "empty", w: odds.empty },
		{ v: "regular", w: odds.regular },
	])!
	if (roll === "galatron") return GALATRON
	if (roll === "empty") return null
	const machine = GESTALT.gestaltKind({ kind: state.empireTypes[empire]!.kind }) === "machine"
	const rows = TABLE.lootbox.filter((row) => !(row.id === FOOD_BOX && machine) && !(row.id === TRADE_ROUTE_BOX && CARAVAN_DEALS.timed({ state, empire, modifier: TRADE_ROUTE })))
	return rng.weightedChoice(rows.map((row) => ({ v: row.id, w: row.weight })))!
}

function open({ state, empire }: EmpireRef): void {
	const found = contents({ state, empire })
	state.actors.caravaneers.stats.boxes += 1
	if (found === GALATRON) {
		if (RELIC.grant({ state, empire, relic: GALATRON })) state.actors.caravaneers.galatronOwner = empire
		return
	}
	const row = TABLE.lootbox.find((entry) => entry.id === found)
	if (row === undefined) return
	grant({ state, empire, income: row.income, flat: row.flat })
	if (row.modifier !== "") CARAVAN_DEALS.addTimed({ state, empire, modifier: row.modifier, days: FOREVER_DAYS })
}

function lootbox({ state, empire }: EmpireRef): CaravanRejection | null {
	const wallet = walletOf({ state, empire })
	const refused = pay({ state, empire, wallet })
	if (refused !== null) return refused
	open({ state, empire })
	wallet.boxes += 1
	if (wallet.boxes > C.boxesBeforeEnergy && !wallet.buying) {
		wallet.buying = true
		wallet.boxCost = C.boxEnergyStart
	}
	return null
}

function payouts({ state }: StateRef): void {
	for (const timed of state.actors.caravaneers.timed) {
		const row = TABLE.payouts.find((entry) => entry.id === timed.modifier)
		if (row === undefined || timed.until <= state.day) continue
		const stock = state.stockpiles[timed.empire]!.resources
		stock.energy += row.energy
		stock.minerals += row.minerals
	}
}

export const CARAVAN_CASINO = { walletOf, buyPackage, spin, lootbox, payouts }
