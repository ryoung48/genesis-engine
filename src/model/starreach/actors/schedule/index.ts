import type { ChanceParams, RollParams, StateRef } from "@/model/starreach/actors/schedule/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { STATE } from "@/model/starreach/state"

const MONTHS_PER_YEAR = 12

function monthlyChance({ meanMonths }: ChanceParams): number {
	return 1 - 0.5 ** (1 / meanMonths)
}

function yearly({ state }: StateRef): boolean {
	return state.day % PROGRESSION.DAYS_PER_YEAR === 0
}

function years({ state }: StateRef): number {
	return state.day / PROGRESSION.DAYS_PER_YEAR
}

function midYears({ state }: StateRef): number {
	return years({ state }) - state.actors.midGameStart
}

function endYears({ state }: StateRef): number {
	return years({ state }) - state.actors.endGameStart
}

function roll({ state, chance }: RollParams): boolean {
	return STATE.rng({ state }).random() < chance
}

export const ACTOR_SCHEDULE = { MONTHS_PER_YEAR, monthlyChance, yearly, years, midYears, endYears, roll }
