import { ARCHIVE_HOLDINGS } from "@/model/starreach/archive/holdings"
import type { EmpireArchive, EmpireRef, EmpireRowRef, ListParams, Listed, SortParams } from "@/model/starreach/archive/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { CONDITIONS } from "@/model/starreach/conditions"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { COST } from "@/model/starreach/research/cost"
import { TABLES } from "@/model/starreach/tables"
import type { SpecimenRow } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.archive()
const C = TABLE.constants[0]
const TECH = "galactic-archivism"
const BANK_FACTOR = 4

function emptyArchive(): EmpireArchive {
	return { held: [], unlocked: { "aesthetic-wonder": 0, "historical-item": 0, "xeno-geology": 0 } }
}

function seed({ state }: StepParams): void {
	state.archive.empires = state.stockpiles.map(() => emptyArchive())
}

function addEmpire({ state }: StepParams): void {
	state.archive.empires.push(emptyArchive())
}

function open({ state, empire }: EmpireRef): boolean {
	return PREREQUISITES.met({ state, empire, techs: [TECH] })
}

function rarityIndex({ row }: { row: SpecimenRow }): number {
	return C.rarities.indexOf(row.rarity)
}

function sizeEffect({ state, empire }: EmpireRef): number {
	return C.sizeEffectBase * Math.max(0, COST.empireSize({ state, empire }) - C.sizeEffectOffset) + 1
}

function exhibited({ state, empire }: EmpireRef): SpecimenRow[] {
	return ARCHIVE_HOLDINGS.held({ state, empire }).filter((entry) => entry.exhibited).map((entry) => ARCHIVE_HOLDINGS.row({ id: entry.specimen })!)
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const sum: Record<string, number> = {}
	let context: ReturnType<typeof OFFERS.context> | undefined
	for (const row of exhibited({ state, empire: scope.empire })) {
		for (const passive of row.passive) {
			if (passive.when.op !== "const") context ??= OFFERS.context({ state, empire: scope.empire })
			if (!(passive.when.op === "const" ? passive.when.value : CONDITIONS.evaluate({ predicate: passive.when, context: context! }))) continue
			for (const entry of passive.modifiers) sum[entry.key] = (sum[entry.key] ?? 0) + entry.value
		}
	}
	return sum as ModifierSet
}

function stockOf({ state, empire }: EmpireRef): Record<string, number> {
	return state.stockpiles[empire]!.resources as Record<string, number>
}

function salePrice({ state, empire, row }: EmpireRowRef): number {
	return C.sellValues[rarityIndex({ row })]! * Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["specimen-selling"] ?? 0))
}

function bestFirst({ rows }: SortParams): void {
	rows.sort((a, b) => rarityIndex({ row: b.row }) - rarityIndex({ row: a.row }) || a.row.id.localeCompare(b.row.id))
}

function listOf({ state, empire, type, shown }: ListParams): Listed[] {
	const list = ARCHIVE_HOLDINGS.held({ state, empire })
		.filter((entry) => entry.exhibited === shown)
		.map((entry) => ({ entry, row: ARCHIVE_HOLDINGS.row({ id: entry.specimen })! }))
		.filter(({ row }) => row.type === type)
	bestFirst({ rows: list })
	return list
}

function unlockNext({ state, empire }: EmpireRef): void {
	const record = state.archive.empires[empire]!
	const type = C.types.filter((entry) => record.unlocked[entry] < C.exhibits).sort((a, b) => record.unlocked[a] - record.unlocked[b])[0]
	if (type === undefined) return
	const mult = Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["exhibit-unlock-cost"] ?? 0))
	const cost = C.unlockCosts[record.unlocked[type]]! * mult
	const stock = stockOf({ state, empire })
	if ((stock.energy ?? 0) < cost * BANK_FACTOR) return
	stock.energy = (stock.energy ?? 0) - cost
	record.unlocked[type] += 1
	state.archive.stats.unlocks += 1
}

function arrange({ state, empire }: EmpireRef): boolean {
	const record = state.archive.empires[empire]!
	let changed = false
	for (const type of C.types) {
		const shown = listOf({ state, empire, type, shown: true })
		const stored = listOf({ state, empire, type, shown: false }).filter(({ entry }) => entry.storedUntil <= state.day)
		for (const candidate of stored) {
			if (shown.length < record.unlocked[type]) {
				candidate.entry.exhibited = true
				shown.push(candidate)
				changed = true
				continue
			}
			const worst = shown[shown.length - 1]
			if (worst === undefined || rarityIndex({ row: candidate.row }) <= rarityIndex({ row: worst.row })) break
			worst.entry.exhibited = false
			worst.entry.storedUntil = state.day + C.cooldownDays
			candidate.entry.exhibited = true
			shown.pop()
			shown.push(candidate)
			bestFirst({ rows: shown })
			state.archive.stats.swapped += 1
			changed = true
		}
	}
	return changed
}

function sellOverflow({ state, empire }: EmpireRef): void {
	const record = state.archive.empires[empire]!
	const stored = record.held.filter((entry) => !entry.exhibited)
	const over = stored.length - C.storageSlots
	if (over <= 0) return
	const rows = stored.map((entry) => ({ entry, row: ARCHIVE_HOLDINGS.row({ id: entry.specimen })! })).filter(({ row }) => row.sellable)
	rows.sort((a, b) => rarityIndex({ row: a.row }) - rarityIndex({ row: b.row }) || a.row.id.localeCompare(b.row.id))
	const stock = stockOf({ state, empire })
	for (const { entry, row } of rows.slice(0, over)) {
		const price = salePrice({ state, empire, row })
		stock.energy = (stock.energy ?? 0) + price
		state.archive.stats.sold += 1
		state.archive.stats.energyFromSales += price
		record.held = record.held.filter((held) => held !== entry)
	}
}

function settle({ state, empire }: EmpireRef): void {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const stock = stockOf({ state, empire })
	const effect = sizeEffect({ state, empire })
	for (const row of exhibited({ state, empire })) {
		stock.energy = (stock.energy ?? 0) - C.upkeepEnergy[rarityIndex({ row })]! * effect
		const mult = 1 + (mods["specimens-mult"] ?? 0) + (mods[`specimens-mult:${row.type}`] ?? 0)
		for (const [resource, amount] of Object.entries(row.produces)) stock[resource] = (stock[resource] ?? 0) + amount * mult
	}
}

function monthly({ state }: StepParams): void {
	while (state.archive.empires.length < state.stockpiles.length) state.archive.empires.push(emptyArchive())
	for (let empire = 0; empire < state.archive.empires.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || state.archive.empires[empire]!.held.length === 0 || !open({ state, empire })) continue
		unlockNext({ state, empire })
		if (arrange({ state, empire })) MODIFIERS.invalidate()
		sellOverflow({ state, empire })
		settle({ state, empire })
	}
}

function exhibitedCount({ state, empire }: EmpireRef): number {
	return exhibited({ state, empire }).length
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Specimens", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [monthly],
	generationSteps: [seed],
}

export const ARCHIVE = { registration, addEmpire, open, exhibitedCount }
