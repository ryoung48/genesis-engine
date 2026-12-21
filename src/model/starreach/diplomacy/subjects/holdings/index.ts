import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import type {
	BuildParams,
	HoldingRef,
	RecordOnlyParams,
	RecordParams,
	RowOnlyParams,
	RowParams,
	SlotParams,
	SlotsParams,
	YieldParams,
} from "@/model/starreach/diplomacy/subjects/holdings/types"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import type { Holding, SubjectResult } from "@/model/starreach/diplomacy/subjects/types"
import type { ResourceId, ResourceStock } from "@/model/starreach/economy/types"
import { TABLES } from "@/model/starreach/tables"
import type { HoldingAmount, HoldingJobRow, HoldingRequirement, HoldingRow, ModifierEntry } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.holdings()
const SUBJECT_CONSTANTS = TABLES.subjects().constants[0]
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const ROWS = new Map<string, HoldingRow>(TABLE.holdings.map((row) => [row.id, row]))
const JOBS = new Map<string, HoldingJobRow>(TABLE.jobs.map((row) => [row.id, row]))

function rows(): HoldingRow[] {
	return TABLE.holdings
}

function row({ id }: HoldingRef): HoldingRow | undefined {
	return ROWS.get(id)
}

function limit({ record }: RecordOnlyParams): number {
	const preset = SUBJECT_PRESETS.row({ preset: record.preset })
	return Math.min(SUBJECT_CONSTANTS.maxPlanetSubjectHoldingBuildingSlots, SUBJECT_CONSTANTS.basePlanetSubjectHoldingBuildingSlots + preset.holdingsLimit)
}

function gestaltEmpire({ state, empire }: { state: RecordParams["state"]; empire: number }): boolean {
	const kind = state.empireTypes[empire]!.kind
	return kind === "hive" || kind === "machine"
}

function machineEmpire({ state, empire }: { state: RecordParams["state"]; empire: number }): boolean {
	return state.empireTypes[empire]!.kind === "machine"
}

function met({ state, record, colony, requirement }: SlotParams & { requirement: HoldingRequirement }): boolean {
	const overlord = state.governments[record.overlord]!
	const subject = state.governments[record.subject]!
	switch (requirement.kind) {
		case "capital":
			return state.colonies[colony]!.capitalTier > 0
		case "min-pops":
			return COLONY.totalPops({ groups: state.colonies[colony]!.groups }) >= Number(requirement.value)
		case "overlord-organic":
			return state.empireTypes[record.overlord]!.kind === "regular"
		case "overlord-hive":
			return state.empireTypes[record.overlord]!.kind === "hive"
		case "overlord-machine":
			return machineEmpire({ state, empire: record.overlord })
		case "overlord-civic":
			return overlord.civics.includes(requirement.value)
		case "not-overlord-civic":
			return !overlord.civics.includes(requirement.value)
		case "overlord-origin":
			return state.empireTypes[record.overlord]!.origin === requirement.value
		case "overlord-tech":
			return state.techs[record.overlord]!.includes(requirement.value)
		case "subject-specialist":
			return record.specialist === requirement.value
		case "not-subject-civic":
			return !subject.civics.includes(requirement.value)
		case "not-subject-origin":
			return state.empireTypes[record.subject]!.origin !== requirement.value
		case "not-subject-machine":
			return !machineEmpire({ state, empire: record.subject })
	}
}

function placed({ record, row: entry }: SlotsParams): Holding[] {
	return record.holdings.filter((holding) => holding.id === entry.id)
}

function open({ state, record, colony, row: entry }: RowParams): boolean {
	const mine = placed({ state, record, row: entry })
	if (mine.length > 0 && (entry.limit === "empire" || mine.some((holding) => holding.colony === colony))) return false
	return entry.requires.every((requirement) => met({ state, record, colony, requirement }))
}

function colonyOf({ state, record, colony }: SlotParams): Colony | undefined {
	const found = state.colonies[colony]
	return found !== undefined && found.empire === record.subject && found.occupier < 0 ? found : undefined
}

function available({ state, record, colony }: SlotParams): HoldingRow[] {
	if (colonyOf({ state, record, colony }) === undefined || record.holdings.length >= limit({ record })) return []
	return TABLE.holdings.filter((entry) => open({ state, record, colony, row: entry }))
}

function affordable({ state, record, row: entry }: SlotsParams): boolean {
	const stock = state.stockpiles[record.overlord]!.resources
	return entry.cost.every((amount) => stock[amount.resource as ResourceId] >= amount.amount)
}

function validate({ state, overlord, subject, colony, holding }: BuildParams): SubjectResult {
	const record = SUBJECT_RECORDS.of({ state, subject })
	if (record === undefined || record.overlord !== overlord) return { accepted: false, reason: "not-subject" }
	const entry = ROWS.get(holding)
	if (entry === undefined) return { accepted: false, reason: "invalid-holding" }
	if (colonyOf({ state, record, colony }) === undefined) return { accepted: false, reason: "invalid-colony" }
	if (record.holdings.length >= limit({ record })) return { accepted: false, reason: "no-slot" }
	if (!open({ state, record, colony, row: entry })) return { accepted: false, reason: "holding-unavailable" }
	return affordable({ state, record, row: entry }) ? { accepted: true } : { accepted: false, reason: "unaffordable" }
}

function build({ state, overlord, subject, colony, holding }: BuildParams): void {
	const record = SUBJECT_RECORDS.of({ state, subject })!
	const entry = ROWS.get(holding)!
	const stock = state.stockpiles[overlord]!.resources
	for (const amount of entry.cost) stock[amount.resource as ResourceId] -= amount.amount
	record.holdings.push({ id: entry.id, colony, ready: state.day + entry.buildDays })
}

function trim({ record }: RecordOnlyParams): void {
	record.holdings.splice(limit({ record }))
}

function ready({ state, holding }: { state: RecordParams["state"]; holding: Holding }): boolean {
	return holding.ready <= state.day
}

function loyaltyOf({ state, record, holding }: RecordParams & { holding: Holding }): number {
	const entry = ROWS.get(holding.id)!
	const ethics = state.governments[record.subject]!.ethics
	let total = entry.loyalty
	for (const by of entry.loyaltyBy) if (ethics.includes(by.ethic) === by.present) total += by.value
	return total
}

function loyalty({ state, record }: RecordParams): number {
	return record.holdings.filter((holding) => ready({ state, holding })).reduce((sum, holding) => sum + loyaltyOf({ state, record, holding }), 0)
}

function entries({ state, record }: RecordParams): ModifierEntry[] {
	return record.holdings.filter((holding) => ready({ state, holding })).flatMap((holding) => ROWS.get(holding.id)!.modifiers)
}

function jobsOf({ state, record, row: entry }: SlotsParams): { job: HoldingJobRow; slots: number }[] {
	const gestalt = gestaltEmpire({ state, empire: record.subject }) ? "yes" : "no"
	return entry.jobs.filter((slot) => slot.gestalt === "any" || slot.gestalt === gestalt).map((slot) => ({ job: JOBS.get(slot.job)!, slots: slot.slots }))
}

function credit({ stock, amounts, scale }: { stock: ResourceStock; amounts: HoldingAmount[]; scale: number }): void {
	for (const amount of amounts) stock[amount.resource as ResourceId] += amount.amount * scale
}

function settle({ state, record, holding, spare }: YieldParams & { holding: Holding }): void {
	const entry = ROWS.get(holding.id)!
	const overlord = state.stockpiles[record.overlord]!
	if (entry.upkeep.some((amount) => overlord.resources[amount.resource as ResourceId] < amount.amount)) return
	credit({ stock: overlord.resources, amounts: entry.upkeep, scale: -1 })
	credit({ stock: overlord.net, amounts: entry.upkeep, scale: -1 })
	credit({ stock: overlord.resources, amounts: entry.produces, scale: 1 })
	credit({ stock: overlord.net, amounts: entry.produces, scale: 1 })
	const subject = state.stockpiles[record.subject]!
	for (const { job, slots } of jobsOf({ state, record, row: entry })) {
		const left = spare.get(holding.colony) ?? 0
		const filled = Math.min(slots, left)
		spare.set(holding.colony, left - filled)
		const workers = filled / POPS_PER_JOB
		credit({ stock: overlord.resources, amounts: job.overlordProduces, scale: workers })
		credit({ stock: overlord.net, amounts: job.overlordProduces, scale: workers })
		credit({ stock: overlord.resources, amounts: job.overlordUpkeep, scale: -workers })
		credit({ stock: overlord.net, amounts: job.overlordUpkeep, scale: -workers })
		credit({ stock: subject.resources, amounts: job.subjectProduces, scale: workers })
		credit({ stock: subject.net, amounts: job.subjectProduces, scale: workers })
		credit({ stock: subject.resources, amounts: job.subjectUpkeep, scale: -workers })
		credit({ stock: subject.net, amounts: job.subjectUpkeep, scale: -workers })
	}
}

function unemployed({ state, colony }: { state: RecordParams["state"]; colony: number }): number {
	return state.colonies[colony]!.report.unemployed.reduce((sum, count) => sum + count, 0)
}

function monthOf({ state, record }: RecordParams): void {
	const spare = new Map<number, number>()
	for (const holding of record.holdings) if (!spare.has(holding.colony)) spare.set(holding.colony, unemployed({ state, colony: holding.colony }))
	for (const holding of record.holdings) if (ready({ state, holding })) settle({ state, record, holding, spare })
}

function month({ state }: StepParams): void {
	for (const record of state.subjects) monthOf({ state, record })
}

function worth({ row: entry, state, record }: RowOnlyParams & RecordParams): number {
	const jobs = jobsOf({ state, record, row: entry })
	const gain = (amounts: HoldingAmount[], scale: number): number => amounts.reduce((sum, amount) => sum + amount.amount * scale, 0)
	let total = gain(entry.produces, 1) - gain(entry.upkeep, 1)
	for (const { job, slots } of jobs) total += gain(job.overlordProduces, slots / POPS_PER_JOB) - gain(job.overlordUpkeep, slots / POPS_PER_JOB)
	return total
}

export const HOLDINGS = { rows, row, limit, available, validate, build, trim, loyalty, entries, month, worth }
