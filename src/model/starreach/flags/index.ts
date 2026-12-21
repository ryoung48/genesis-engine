import type { EmpireRef, FlagAmountRef, FlagLedger, FlagRef } from "@/model/starreach/flags/types"

function of({ state, empire }: EmpireRef): FlagLedger {
	while (state.flags.length <= empire) state.flags.push({})
	return state.flags[empire]!
}

function value({ state, empire, flag }: FlagRef): number {
	return state.flags[empire]?.[flag] ?? 0
}

function atLeast({ state, empire, flag, amount }: FlagAmountRef): void {
	const ledger = of({ state, empire })
	ledger[flag] = Math.max(ledger[flag] ?? 0, amount)
}

function raise({ state, empire, flag }: FlagRef): void {
	atLeast({ state, empire, flag, amount: 1 })
}

function add({ state, empire, flag, amount }: FlagAmountRef): void {
	const ledger = of({ state, empire })
	ledger[flag] = (ledger[flag] ?? 0) + amount
}

function clear({ state, empire, flag }: FlagRef): void {
	delete of({ state, empire })[flag]
}

export const FLAGS = { of, value, raise, atLeast, add, clear }
