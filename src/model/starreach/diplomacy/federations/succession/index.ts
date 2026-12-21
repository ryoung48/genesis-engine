import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import type { SuccessionPower } from "@/model/starreach/diplomacy/federations/laws/rules/types"
import type { PowerRef, PowerRule, RankedRef, SetPowerRuleParams, SuccessionRef } from "@/model/starreach/diplomacy/federations/succession/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.federations().constants[0]
const STATUS_CHANGE = "status-change"
const TERM_YEARS = /^years-(\d+)$/
const RANDOM = "random"
const DIPLOMATIC: SuccessionPower = "diplomatic-weight"

function fleetPower({ state, empire }: PowerRef): number {
	return 1 + state.relations.strength[empire]!
}

let powerRule: PowerRule = fleetPower

function setPowerRule({ rule }: SetPowerRuleParams): void {
	powerRule = rule
}

function power({ state, empire, power: kind }: PowerRef): number {
	return powerRule({ state, empire, power: kind })
}

function measure({ federation }: Pick<SuccessionRef, "federation">): SuccessionPower {
	return LAW_RULES.successionPower({ federation }) ?? DIPLOMATIC
}

function ranked({ state, federation, pool }: RankedRef): number[] {
	const kind = measure({ federation })
	return pool.map((empire) => ({ empire, weight: power({ state, empire, power: kind }) })).sort((a, b) => b.weight - a.weight || a.empire - b.empire).map((entry) => entry.empire)
}

function choose({ state, federation }: SuccessionRef): number {
	const type = LAW_RULES.successionType({ federation })
	if (LAW_RULES.successionPower({ federation }) !== null) return ranked({ state, federation, pool: federation.members })[0]!
	const others = federation.members.filter((member) => member !== federation.president)
	if (type === RANDOM) return STATE.rng({ state }).choice(others)
	let pool = others.filter((member) => !federation.served.includes(member))
	if (pool.length === 0) {
		federation.served = []
		pool = others
	}
	return ranked({ state, federation, pool })[0]!
}

function termDays({ federation }: Pick<SuccessionRef, "federation">): number | null {
	const years = TERM_YEARS.exec(federation.rules["succession-term"] ?? "")
	return years === null ? null : Number(years[1]) * PROGRESSION.DAYS_PER_YEAR
}

function crown({ state, federation, empire }: SuccessionRef & { empire: number }): void {
	federation.president = empire
	federation.presidentSince = state.day
	if (!federation.served.includes(empire)) federation.served.push(empire)
}

function elect({ state, federation }: SuccessionRef): void {
	crown({ state, federation, empire: choose({ state, federation }) })
}

function surpasser({ state, federation }: SuccessionRef): number | null {
	const kind = measure({ federation })
	const current = power({ state, empire: federation.president, power: kind })
	const best = ranked({ state, federation, pool: federation.members.filter((member) => member !== federation.president) })[0]
	return best !== undefined && power({ state, empire: best, power: kind }) >= current * CONSTANTS.leaderPowerThreshold ? best : null
}

function step({ state, federation }: SuccessionRef): void {
	if (LAW_RULES.successionType({ federation }) === undefined) return
	if (federation.rules["succession-term"] === STATUS_CHANGE) {
		const best = surpasser({ state, federation })
		if (best !== null) crown({ state, federation, empire: best })
		return
	}
	const days = termDays({ federation })
	if (days !== null && state.day - federation.presidentSince >= days) elect({ state, federation })
}

export const SUCCESSION = { setPowerRule, power, elect, step }
