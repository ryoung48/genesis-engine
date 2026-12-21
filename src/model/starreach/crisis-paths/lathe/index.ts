import { OBJECTIVES } from "@/model/starreach/crisis-paths/objectives"
import type { CostRef, ModuleRef, Output, Project, ProjectRef, RecordOnly, RecordRef } from "@/model/starreach/crisis-paths/lathe/types"
import { FLAGS } from "@/model/starreach/flags"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { COLONY } from "@/model/starreach/colonies"
import { TABLES } from "@/model/starreach/tables"
import type { LatheRow } from "@/model/starreach/tables/types"
import type { ResourceId } from "@/model/starreach/economy/types"

const PATHS = TABLES.crisisPaths()
const C = PATHS.constants[0]
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const ROWS = new Map<string, LatheRow>(PATHS.lathe.map((row) => [row.id, row]))
const WORLD = "cosmogenesis-world"
const NEEDLE = "cosmogenesis-needle"
const WORLD_BUILT_FLAG = "cosmogenesis_world_built"
const NEEDLE_BUILT_FLAG = "cosmogenesis_needle_built"
const CAPITAL_TIERS = ["lathe-capital", "lathe-major-capital", "lathe-super-capital"]
const MODULE_ORDER = ["lathe-life-support", "lathe-overclocker", "lathe-resonator", "lathe-preserver", "lathe-stabilisator", "lathe-reactor"]
const CHIP_RAW_PER_POP = 0.01
const CHIP_MULT_DIVISOR = 20
const CHIP_UPKEEP_DIVISOR = 40
const PROJECTS = new Map<string, Project>([
	[WORLD, { id: WORLD, days: C.worldBuildDays, cost: toCost(PATHS.costs[0].world), tech: "cosmogenesis-world" }],
	[NEEDLE, { id: NEEDLE, days: C.needleBuildDays, cost: toCost(PATHS.costs[0].needle), tech: "cosmogenesis-crisis-5" }],
	...PATHS.lathe.filter((row) => row.id !== "lathe-capital").map((row): [string, Project] => [row.id, { id: row.id, days: row.buildDays, cost: row.cost, tech: row.awards[0] ?? "" }]),
])

function toCost(entries: { resource: string; amount: number }[]): Record<string, number> {
	return Object.fromEntries(entries.map((entry) => [entry.resource, entry.amount]))
}

function moduleCount({ record, id }: ModuleRef): number {
	return record.modules[id] ?? 0
}

function housing({ record }: RecordOnly): number {
	if (!record.worldDone) return 0
	const capital = ROWS.get(CAPITAL_TIERS[record.capital - 2] ?? CAPITAL_TIERS[0]!)!
	return capital.housing + moduleCount({ record, id: "lathe-life-support" }) * ROWS.get("lathe-life-support")!.housing
}

function chipMult({ record }: RecordOnly): number {
	const raw = record.chips * CHIP_RAW_PER_POP
	return raw / CHIP_MULT_DIVISOR
}

function output({ record }: RecordOnly): Output {
	const mult = chipMult({ record })
	const boost = 1 + moduleCount({ record, id: "lathe-resonator" }) * ROWS.get("lathe-resonator")!.chipMult * record.chips * CHIP_RAW_PER_POP
	const over = moduleCount({ record, id: "lathe-overclocker" })
	const row = ROWS.get("lathe-overclocker")!
	const each = C.chipResearch + over * row.chipResearch.physics
	return {
		physics: each * mult * boost,
		society: each * mult * boost,
		engineering: each * mult * boost,
		advancedLogic: (C.chipLogic + over * row.chipLogic) * mult * boost,
	}
}

function affordable({ state, empire, cost }: CostRef): boolean {
	const stock = state.stockpiles[empire]!.resources
	return Object.entries(cost).every(([resource, amount]) => stock[resource as ResourceId] >= amount)
}

function pay({ state, empire, cost }: CostRef): void {
	const stock = state.stockpiles[empire]!.resources
	for (const [resource, amount] of Object.entries(cost)) stock[resource as ResourceId] -= amount
}

function installment({ project }: { project: Project }): Record<string, number> {
	const months = project.days / DAYS_PER_MONTH
	return Object.fromEntries(Object.entries(project.cost).map(([resource, amount]) => [resource, amount / months]))
}

function eligible({ state, record, id }: ProjectRef): boolean {
	const project = PROJECTS.get(id)!
	if (project.tech !== "" && !(state.techs[record.empire] ?? []).includes(project.tech)) return false
	if (id === WORLD) return !record.worldDone
	if (!record.worldDone) return false
	if (id === NEEDLE) return record.needleDone < 0 && FLAGS.value({ state, empire: record.empire, flag: NEEDLE_BUILT_FLAG }) === 0
	if (id === "lathe-major-capital") return record.capital === 2
	if (id === "lathe-super-capital") return record.capital === 3
	return moduleCount({ record, id }) < ROWS.get(id)!.limit
}

function choose({ state, record }: RecordRef): string {
	const order = [WORLD, NEEDLE, "lathe-major-capital", "lathe-super-capital", ...MODULE_ORDER]
	return order.find((id) => eligible({ state, record, id })) ?? ""
}

function finish({ state, record }: RecordRef): void {
	const id = record.building
	if (id === WORLD) {
		record.worldDone = true
		record.capital = 2
		FLAGS.raise({ state, empire: record.empire, flag: WORLD_BUILT_FLAG })
	} else if (id === NEEDLE) {
		record.needleDone = state.day
		FLAGS.raise({ state, empire: record.empire, flag: NEEDLE_BUILT_FLAG })
	} else if (id === "lathe-major-capital") record.capital = 3
	else if (id === "lathe-super-capital") record.capital = 4
	else record.modules[id] = (record.modules[id] ?? 0) + 1
	record.building = ""
	record.buildDone = 0
}

function construct({ state, record }: RecordRef): void {
	if (record.building === "") {
		const next = choose({ state, record })
		if (next === "") return
		record.building = next
		record.buildDone = 0
		if (next === WORLD) record.worldDay = state.day
		if (next === NEEDLE) record.needleDay = state.day
	}
	const project = PROJECTS.get(record.building)!
	const cost = installment({ project })
	if (!affordable({ state, empire: record.empire, cost })) return
	pay({ state, empire: record.empire, cost })
	record.buildDone += DAYS_PER_MONTH
	if (record.buildDone >= project.days) finish({ state, record })
}

function upkeep({ state, record }: RecordRef): void {
	if (!record.worldDone) return
	const stock = state.stockpiles[record.empire]!.resources
	const rows = [ROWS.get(CAPITAL_TIERS[record.capital - 2]!)!, ...Object.entries(record.modules).flatMap(([id, count]) => Array.from({ length: count }, () => ROWS.get(id)!))]
	for (const row of rows) for (const [resource, amount] of Object.entries(row.upkeep)) stock[resource as ResourceId] = Math.max(0, stock[resource as ResourceId] - amount)
	stock.energy = Math.max(0, stock.energy - C.chipUpkeepEnergy * record.chips * CHIP_RAW_PER_POP / CHIP_UPKEEP_DIVISOR)
}

function upload({ state, record }: RecordRef): void {
	let room = Math.min(C.resettleDeclineRate, housing({ record }) - record.chips)
	if (room <= 0) return
	const donors = state.colonies.filter((colony) => colony.empire === record.empire && colony.capitalTier === 0).sort((a, b) => COLONY.totalPops({ groups: b.groups }) - COLONY.totalPops({ groups: a.groups }))
	for (const colony of donors) {
		for (const group of colony.groups) {
			const taken = Math.min(room, Math.max(0, group.count - 1))
			group.count -= taken
			record.chips += taken
			room -= taken
			if (room <= 0) return
		}
	}
}

function produce({ state, record }: RecordRef): void {
	if (!record.worldDone) return
	const gained = output({ record })
	const stock = state.stockpiles[record.empire]!.resources
	stock.physics += gained.physics
	stock.society += gained.society
	stock.engineering += gained.engineering
	record.produced += gained.advancedLogic
	OBJECTIVES.bank({ state, record, id: "crisobj-neural-chips", amount: gained.advancedLogic })
}

function month({ state, record }: RecordRef): void {
	if ((state.techs[record.empire] ?? []).length === 0) return
	construct({ state, record })
	upload({ state, record })
	upkeep({ state, record })
	produce({ state, record })
}

export const LATHE = { month, housing, output, choose, WORLD, NEEDLE }
