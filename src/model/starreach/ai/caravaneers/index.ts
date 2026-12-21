import { CARAVAN_CASINO } from "@/model/starreach/actors/caravaneers/casino"
import { CARAVAN_DEALS } from "@/model/starreach/actors/caravaneers/deals"
import type { CasinoChoice, EmpireParams, OfferParams } from "@/model/starreach/ai/caravaneers/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"

const TABLE = TABLES.caravaneers()
const C = TABLE.constants[0]
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const CASINO_MONTH = 5
const CASINO_ACTIONS = 50
const EXIT_WEIGHT = 1

function answer({ state, empire, offer }: OfferParams): void {
	const rng = STATE.rng({ state })
	const options: ("take" | "getback" | "exit")[] = CARAVAN_DEALS.allowed({ state, offer }) ? ["take", "getback", "exit"] : ["getback", "exit"]
	const choice = rng.choice(options)
	if (choice === "getback") offer.handled = true
	else COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: choice === "take" ? "take" : "decline", fleet: offer.fleet } } })
}

function offers({ state, empire }: EmpireParams): void {
	for (const offer of state.actors.caravaneers.offers.filter((entry) => entry.empire === empire && !entry.handled && entry.until > state.day)) answer({ state, empire, offer })
}

function deploy({ state, empire }: EmpireParams): void {
	for (const decision of TABLE.decisions) COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: "deploy", decision: decision.id } } })
}

function weights({ state, empire }: EmpireParams): { v: CasinoChoice; w: number }[] {
	const wallet = CARAVAN_CASINO.walletOf({ state, empire })
	const energy = state.stockpiles[empire]!.resources.energy
	const chance = C.aiChance
	return [
		{ v: "slots", w: wallet.coinz < C.aiSlotsMinCoinz ? 0 : chance.slots },
		{ v: "lootbox", w: wallet.coinz < C.aiLootboxMinCoinz || wallet.buying ? 0 : chance.lootbox },
		{ v: "coinz", w: energy >= C.aiMinEnergy || wallet.coinz < C.aiMaxCoinz ? chance.coinz : 0 },
		{ v: "exit", w: EXIT_WEIGHT },
	]
}

function eligible({ state, empire }: EmpireParams): boolean {
	const stock = state.stockpiles[empire]!
	const wallet = CARAVAN_CASINO.walletOf({ state, empire })
	return (stock.resources.energy >= C.aiMinEnergy && stock.net.energy >= C.aiMinEnergyIncome) || wallet.coinz >= C.aiCoinzForCasino
}

function casino({ state, empire }: EmpireParams): void {
	const { home } = state.actors.caravaneers
	if (home < 0 || !RELATIONS.hasContact({ state, a: empire, b: home }) || !eligible({ state, empire })) return
	const rng = STATE.rng({ state })
	for (let action = 0; action < CASINO_ACTIONS; action++) {
		const choice = rng.weightedChoice(weights({ state, empire }))!
		if (choice === "exit") return
		const stock = state.stockpiles[empire]!.resources
		if (choice === "coinz") {
			const index = rng.weightedChoice(C.coinzPackages.map((row, slot) => ({ v: slot, w: stock.energy >= row.energy ? C.aiPackageChance[slot]! : 0 })))
			if (index === undefined) return
			COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: "coinz", package: index } } })
		} else COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: choice } } })
	}
}

function step({ state }: StepParams): void {
	if (state.actors.caravaneers.home < 0) return
	const yearly = Math.floor((state.day % PROGRESSION.DAYS_PER_YEAR) / DAYS_PER_MONTH) === CASINO_MONTH
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire }) || state.wars.eliminated.includes(empire)) continue
		offers({ state, empire })
		deploy({ state, empire })
		if (yearly) casino({ state, empire })
	}
}

export const AI_CARAVANEERS = { step }
