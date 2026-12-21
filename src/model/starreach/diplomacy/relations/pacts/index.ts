import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint" // M31
import { FEDERATION_PACTS } from "@/model/starreach/diplomacy/federations/pacts"
import type { PactIncomeRef } from "@/model/starreach/diplomacy/relations/pacts/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.diplomacy().constants[0]

function baseTrade({ state, empire }: PactIncomeRef): number {
	const stock = state.stockpiles[empire]!
	return stock.tradeProduced - stock.pactTradeIncome
}

function commercialIncome({ state, empire }: PactIncomeRef): number {
	let total = 0
	for (const partner of FEDERATION_PACTS.partners({ state, empire, kind: "commercial" })) total += baseTrade({ state, empire: partner }) // M51f free pacts among members
	return total * CONSTANTS.commercialPactsIncomePercentage
}

function month({ state }: StepParams): void {
	const incomes: number[] = []
	for (let empire = 0; empire < state.stockpiles.length; empire++) incomes.push(commercialIncome({ state, empire }) + BRANCH_OFFICE_FOOTPRINT.income({ state, empire })) // M31
	incomes.forEach((income, empire) => {
		state.stockpiles[empire]!.pactTradeIncome = income
	})
}

export const PACTS = { commercialIncome, month }
