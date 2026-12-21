import { COLONY } from "@/model/starreach/colonies"
import type { ActiveParams, AddParams, ColonyRef, DoublingParams, EmpireRef, KindParams, LevelParams, PulseParams } from "@/model/starreach/crime/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { CrimeEmpireKind } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"
import { MATH } from "@/model/shared/math/core"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine } from "@/model/starreach/modifiers/types"

const TABLE = TABLES.crime()
const C = TABLE.constants[0]
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const DAYS_PER_MONTH = 30
const MONTHS_PER_YEAR = 12
const UNDERWORLD = new Map(TABLE.underworld.map((row) => [row.empire, row.modifier]))
const UPGRADES = new Set(TABLE.incidents.filter((row) => row.replaces !== "").map((row) => row.modifier))
const UNDERWORLD_IDS = new Set([...UNDERWORLD.values(), ...UPGRADES])
const FLAG_APPEARED = "flag:crime-appeared"
const FLAG_DISAPPEARED = "flag:crime-disappeared"
const FLAG_INCIDENT = "flag:crime-incident"
const ANTICRIME = "anticrime-campaign"
const PERMANENT = -1

function kindOf({ state, empire }: KindParams): CrimeEmpireKind {
	const kind = state.empireTypes[empire]!.kind
	return kind === "hive" || kind === "machine" ? kind : "regular"
}

function active({ state, colony, id }: ActiveParams): boolean {
	return SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.modifiers.some((entry) => entry.id === id) ?? false
}

function add({ state, colony, id, days }: AddParams): void {
	const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
	record.modifiers = record.modifiers.filter((entry) => entry.id !== id)
	record.modifiers.push({ id, expires: days === PERMANENT ? PERMANENT : state.day + days })
}

function remove({ state, colony, id }: ActiveParams): void {
	const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
	record.modifiers = record.modifiers.filter((entry) => entry.id !== id)
}

function underworld({ state, colony }: ColonyRef): boolean {
	return [...UNDERWORLD_IDS].some((id) => active({ state, colony, id }))
}

function gestaltOf({ state, colony }: ColonyRef): boolean {
	return EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[colony.empire]! })
}

function popTerm({ state, colony, happiness, stability }: LevelParams): number {
	const gestalt = gestaltOf({ state, colony })
	let pops = 0
	colony.groups.forEach((group, index) => {
		const unhappy = gestalt ? 1 - stability / 100 : 1 - (happiness[index] ?? 0)
		pops += group.count * C.popCrime * unhappy
	})
	return pops
}

function campaignTerm({ state, colony }: ColonyRef): number {
	return !gestaltOf({ state, colony }) && active({ state, colony, id: ANTICRIME }) ? (C.anticrimeEnforcerCrime * colony.report.filled.enforcer) / POPS_PER_JOB : 0
}

function level(params: LevelParams): number {
	const { state, colony } = params
	const mods = COLONY.modifiers({ state, colony: colony.id })
	const gestalt = gestaltOf({ state, colony })
	const flat = gestalt ? (mods.deviancy ?? 0) : (mods.crime ?? 0)
	const mult = gestalt ? (mods["deviancy-mult"] ?? 0) : (mods["crime-mult"] ?? 0)
	return MATH.clamp({ value: (popTerm(params) + flat + campaignTerm({ state, colony })) * Math.max(0, 1 + mult), lo: Math.max(C.minCrime, mods["crime-floor"] ?? 0), hi: C.maxCrime }) // M31 branch office crime floor
}

function explain({ state, colony }: ColonyRef): ExplainLine[] {
	const gestalt = gestaltOf({ state, colony })
	const params = { state, colony, happiness: colony.stability.groupHappiness, stability: colony.stability.value }
	const lines: ExplainLine[] = [
		{ source: gestalt ? "Pops (from instability)" : "Pops (from unhappiness)", kind: "base", value: popTerm(params) },
		...COLONY.explainColony({ state, colony, key: gestalt ? "deviancy" : "crime" }),
	]
	const campaign = campaignTerm({ state, colony })
	if (campaign !== 0) lines.push({ source: "Anticrime campaign", kind: "term", value: campaign })
	const scaled = MODIFIERS.scale({ lines, factors: COLONY.explainColony({ state, colony, key: gestalt ? "deviancy-mult" : "crime-mult" }) })
	return MODIFIERS.catchUp({ lines: MODIFIERS.balance({ lines: scaled, total: level(params) }), total: colony.stability.crime })
}

function doublings({ value, steps }: DoublingParams): number {
	return 2 ** steps.filter((step) => value >= step).length
}

function appearWeight({ state, colony }: ColonyRef): number {
	const crime = colony.stability.crime
	if (COLONY.totalPops({ groups: colony.groups }) <= 0 || crime < C.appearMinCrime || underworld({ state, colony }) || active({ state, colony, id: FLAG_DISAPPEARED })) return 0
	return C.appearWeight * doublings({ value: crime, steps: C.weightDoubleCrime })
}

function disappearWeight({ state, colony }: ColonyRef): number {
	if (!underworld({ state, colony }) || colony.stability.crime > C.disappearMaxCrime || active({ state, colony, id: FLAG_APPEARED })) return 0
	return C.disappearWeight * doublings({ value: colony.report.filled.enforcer, steps: C.weightDoubleEnforcers })
}

function clear({ state, colony }: ColonyRef): void {
	const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
	const incidents = new Set(TABLE.incidents.map((row) => row.modifier))
	record.modifiers = record.modifiers.filter((entry) => !UNDERWORLD_IDS.has(entry.id) && !incidents.has(entry.id))
	add({ state, colony, id: FLAG_DISAPPEARED, days: C.cooldownDays })
}

function colonyPulse({ state, colony }: ColonyRef): void {
	const kind = kindOf({ state, empire: colony.empire })
	const rng = STATE.rng({ state })
	const appear = appearWeight({ state, colony })
	const disappear = disappearWeight({ state, colony })
	const pick = rng.weightedChoice([
		{ v: "appear" as const, w: appear },
		{ v: "disappear" as const, w: disappear },
		{ v: "idle" as const, w: C.idleWeight },
	])
	if (pick === "appear") {
		add({ state, colony, id: UNDERWORLD.get(kind)!, days: PERMANENT })
		add({ state, colony, id: FLAG_APPEARED, days: C.cooldownDays })
	} else if (pick === "disappear") {
		clear({ state, colony })
	}
}

function incident({ state, colony }: ColonyRef): void {
	const kind = kindOf({ state, empire: colony.empire })
	const base = UNDERWORLD.get(kind)!
	const crime = colony.stability.crime
	const rng = STATE.rng({ state })
	const eligible = TABLE.incidents.filter((row) => row.empire === kind && crime >= row.minCrime && (row.replaces === "" || row.replaces === base))
	const idle = TABLE.idle.find((row) => row.empire === kind)!.weight
	const options = [
		...(active({ state, colony, id: base }) ? eligible.map((row) => ({ v: row, w: row.weight })) : []),
		{ v: undefined, w: idle },
	]
	const pick = rng.weightedChoice(options)
	if (pick === undefined) return
	if (pick.replaces !== "") remove({ state, colony, id: pick.replaces })
	add({ state, colony, id: pick.modifier, days: pick.replaces === "" ? C.incidentDays : PERMANENT })
	add({ state, colony, id: FLAG_INCIDENT, days: C.incidentDays })
}

function incidentHost({ state, empire }: EmpireRef): ColonyRef | undefined {
	const hosts = state.colonies.filter(
		(colony) => colony.empire === empire && underworld({ state, colony }) && !active({ state, colony, id: FLAG_INCIDENT }),
	)
	if (hosts.length === 0) return undefined
	return { state, colony: STATE.rng({ state }).choice(hosts) }
}

function pulses({ state, offset }: PulseParams): boolean {
	const month = Math.floor(state.day / DAYS_PER_MONTH)
	return month > 0 && (month + offset) % MONTHS_PER_YEAR === 0
}

function month({ state }: StepParams): void {
	for (const colony of state.colonies) {
		if (pulses({ state, offset: colony.id })) colonyPulse({ state, colony })
	}
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (!pulses({ state, offset: empire })) continue
		const host = incidentHost({ state, empire })
		if (host !== undefined) incident(host)
	}
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const CRIME = { registration, level, explain, gestalt: gestaltOf, month, underworld }
