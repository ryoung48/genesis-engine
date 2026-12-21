import { COLONY } from "@/model/starreach/colonies"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { TABLES } from "@/model/starreach/tables"
import type { ExhaustionParts, ExhaustionRef, MonthRef, ShipLostRef, SideExhaustionRef } from "@/model/starreach/war/exhaustion/types"
import { WAR_GOALS } from "@/model/starreach/war/goals"
import { WAR_OCCUPATION_VALUE } from "@/model/starreach/war/occupation/value"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import type { War, WarSide } from "@/model/starreach/war/types"

const TABLE = TABLES.war()
const CONSTANTS = TABLE.constants[0]
const PERCENT = 100
const MAX_EXHAUSTION = PERCENT
const MONTHS_PER_YEAR = 12
const NONE = 0
const HOPELESS_STEP = TABLE.hopelessModifiers.find((entry) => entry.key === "war-exhaustion")?.value ?? NONE
const UNITS_CAP = PERCENT * CONSTANTS.warExhaustionFromUnitsCutoff
const PASSIVE_CUTOFF = PERCENT * CONSTANTS.warExhaustionPassiveGainCutoff
const HIGH_THRESHOLD = PERCENT * CONSTANTS.warExhaustionHighThreshold
const ATTRITION_MONTHLY = PERCENT * CONSTANTS.warExhaustionFullOccupationAttrition

function ownPops({ state, empire }: Pick<ExhaustionRef, "state" | "empire">): number {
	let total = NONE
	for (const colony of state.colonies) if (colony.empire === empire) total += COLONY.totalPops({ groups: colony.groups })
	return total
}

function rawUnits({ state, war, empire }: ExhaustionRef): number {
	const entry = WAR_RECORDS.participant({ war, empire })!
	const ledger = state.armies.ledger[empire]!
	const pops = Math.max(1, ownPops({ state, empire }))
	const armies = (CONSTANTS.warExhaustionArmyKilledMult * PERCENT * (ledger.assaultLost - entry.assaultLostStart)) / Math.max(1, ledger.assaultPeak)
	const killed = ledger.popsKilled - entry.popsKilledStart
	const bombarded = (PERCENT * killed) / (pops + killed)
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const goal = WAR_GOALS.row({ goal: entry.side === "attackers" ? war.attackerGoal : war.defenderGoal })
	const scale = Math.max(NONE, 1 + (mods["war-exhaustion"] ?? NONE) + HOPELESS_STEP * entry.hopelessMonths) * goal.warExhaustion
	return (entry.passiveUnits + entry.shipUnits + armies + bombarded) * scale + entry.attritionUnits
}

function parts({ state, war, empire }: ExhaustionRef): ExhaustionParts {
	const entry = WAR_RECORDS.participant({ war, empire })!
	const opposing = WAR_RECORDS.members({ war, side: WAR_RECORDS.opposite(entry.side) })
	return { units: Math.min(UNITS_CAP, rawUnits({ state, war, empire })), occupation: PERCENT * WAR_OCCUPATION_VALUE.share({ state, empire, by: opposing }) }
}

function of({ state, war, empire }: ExhaustionRef): number {
	const { units, occupation } = parts({ state, war, empire })
	return Math.min(MAX_EXHAUSTION, units + occupation)
}

function ofSide({ state, war, side }: SideExhaustionRef): number {
	return of({ state, war, empire: WAR_RECORDS.leaderOf({ war, side }) })
}

function sideNaval({ state, war, side }: SideExhaustionRef): number {
	return WAR_RECORDS.members({ war, side }).reduce((sum, empire) => sum + NAVAL.used({ state, empire }), NONE)
}

function passiveMonthly({ state, war }: MonthRef): number {
	const size = sideNaval({ state, war, side: "attackers" }) + sideNaval({ state, war, side: "defenders" })
	const yearly = CONSTANTS.passiveYearlyFit / (CONSTANTS.warExhaustionNavalCapAdd + CONSTANTS.warExhaustionPassiveWarSizeDiv * size)
	return (PERCENT * yearly) / MONTHS_PER_YEAR
}

function fullyOccupied({ state, empire }: Pick<ExhaustionRef, "state" | "empire">): boolean {
	const own = state.colonies.filter((colony) => colony.empire === empire)
	return own.length > 0 && own.every((colony) => colony.occupier !== COLONY.NO_OCCUPIER)
}

function shipLost({ state, war, empire, navalSize }: ShipLostRef): void {
	const entry = WAR_RECORDS.participant({ war, empire })!
	const used = NAVAL.used({ state, empire }) + navalSize
	entry.shipUnits += (PERCENT * CONSTANTS.warExhaustionShipKilledMult * navalSize) / (used + CONSTANTS.warExhaustionNavalCapAdd)
}

function sideAttrition({ state, war, side }: SideExhaustionRef): boolean {
	return fullyOccupied({ state, empire: WAR_RECORDS.leaderOf({ war, side }) })
}

function month({ state, war }: MonthRef): void {
	const passive = passiveMonthly({ state, war })
	const attrition: Record<WarSide, boolean> = { attackers: sideAttrition({ state, war, side: "attackers" }), defenders: sideAttrition({ state, war, side: "defenders" }) }
	for (const entry of war.participants) {
		entry.hopelessMonths = fullyOccupied({ state, empire: entry.empire }) ? entry.hopelessMonths + 1 : NONE
		if (attrition[entry.side]) entry.attritionUnits += ATTRITION_MONTHLY
		if (rawUnits({ state, war, empire: entry.empire }) < PASSIVE_CUTOFF) entry.passiveUnits += passive
		entry.highMonths = of({ state, war, empire: entry.empire }) >= HIGH_THRESHOLD ? entry.highMonths + 1 : NONE
	}
}

function enforcedMonths(war: War, side: WarSide): number {
	return WAR_RECORDS.participant({ war, empire: WAR_RECORDS.leaderOf({ war, side }) })!.highMonths
}

export const WAR_EXHAUSTION = { MAX_EXHAUSTION, parts, of, ofSide, shipLost, month, enforcedMonths }
