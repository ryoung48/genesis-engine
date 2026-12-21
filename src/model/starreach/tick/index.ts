import { EVENT_CHAINS } from "@/model/starreach/events"
import { ESPIONAGE } from "@/model/starreach/espionage"
import { WAR } from "@/model/starreach/war"
import { ARMIES } from "@/model/starreach/armies"
import { BOMBARDED } from "@/model/starreach/bombarded"
import { APOCALYPSE } from "@/model/starreach/apocalypse" // M32
import { COMBAT } from "@/model/starreach/combat"
import { FLEETS } from "@/model/starreach/fleets"
import { FTL } from "@/model/starreach/ftl"
import { SCORE } from "@/model/starreach/score"
import { CRISIS_PATH } from "@/model/starreach/crisis-paths" // M41
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { LEADERS } from "@/model/starreach/leaders"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { TERRAFORM } from "@/model/starreach/terraform"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { STARBASES } from "@/model/starreach/starbases"
import { TERRITORY } from "@/model/starreach/territory"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type {
	AdvanceParams,
	CalendarDate,
	DateOfParams,
	TickParams,
} from "@/model/starreach/tick/types"

const START_YEAR = 2200
const DAYS_PER_MONTH = 30
const MONTHS_PER_YEAR = 12
const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR
const SPEEDS_DAYS_PER_SECOND = [1, 2, 5, 10, 30] as const

function dateOf({ day }: DateOfParams): CalendarDate {
	const year = Math.floor(day / DAYS_PER_YEAR)
	const inYear = day - year * DAYS_PER_YEAR
	const month = Math.floor(inYear / DAYS_PER_MONTH)
	return {
		year: START_YEAR + year,
		month: month + 1,
		dayOfMonth: inYear - month * DAYS_PER_MONTH + 1,
	}
}

function month(params: TickParams): void {
	for (const step of REGISTRY.monthlySteps()) MODIFIERS.frozen(() => step(params))
	for (const step of REGISTRY.aiSteps()) MODIFIERS.frozen(() => step(params))
	SHIPYARDS.refreshAll(params)
}

function day(params: TickParams): void {
	params.state.day += 1
	MODIFIERS.frozen(() => daily(params))
	if (dateOf({ day: params.state.day }).dayOfMonth === 1) month(params)
}

function daily({ state }: TickParams): void {
	const surveyed = KNOWLEDGE.day({ state })
	TERRITORY.day({ state })
	MEGASTRUCTURES.day({ state })
	TERRAFORM.day({ state })
	STARBASES.day({ state })
	SHIPYARDS.day({ state })
	FLEETS.day({ state })
	FTL.day({ state })
	const destroyed = COMBAT.day({ state })
	SCORE.kills({ state, destroyed })
	CRISIS_PATH.kills({ state, destroyed }) // M41
	LEADERS.day({ state, destroyed })
	BOMBARDED.run({ state, hits: ARMIES.day({ state }) })
	APOCALYPSE.day({ state }) // M32
	WAR.day({ state, destroyed })
	ESPIONAGE.day({ state })
	EVENT_CHAINS.day({ state, surveyed })
}

function advance({ state, days }: AdvanceParams): void {
	for (let i = 0; i < days; i++) day({ state })
}

export const TICK = {
	START_YEAR,
	DAYS_PER_MONTH,
	DAYS_PER_YEAR,
	SPEEDS_DAYS_PER_SECOND,
	dateOf,
	day,
	month,
	advance,
}
