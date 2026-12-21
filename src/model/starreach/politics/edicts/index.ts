import { COMMAND_LOG } from "@/model/starreach/commands/log"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { ResourceId } from "@/model/starreach/economy/types"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import type {
	AmountsParams,
	EdictParams,
	EdictResult,
	EmpireEdicts,
	EmpireRef,
	RowRef,
	UnpaidParams,
} from "@/model/starreach/politics/edicts/types"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"
import type { EdictRow } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.edicts()
const CONSTANTS = TABLE.constants[0]
const ROWS = new Map(TABLE.edicts.map((row) => [row.id, row]))
const EFFECTS = new Map(TABLE.edicts.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))

function empty(): EmpireEdicts {
	return { active: [] }
}

function fund({ state, empire }: EmpireRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return Math.max(0, CONSTANTS.edictFundBase + (mods["edict-capacity"] ?? 0)) * Math.max(0, 1 + (mods["edict-fund-mult"] ?? 0))
}

function scaled({ state, empire, row, amounts, modifier }: AmountsParams): Record<string, number> {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const mult = Math.max(0, 1 + (mods[modifier] ?? 0)) * (row.sized ? 1 + CONSTANTS.edictSizeEffect * TRADITIONS.sprawlOverCap({ state, empire }) : 1)
	return Object.fromEntries(Object.entries(amounts).map(([resource, amount]) => [resource, amount * mult]))
}

function cost({ state, empire, row }: RowRef): Record<string, number> {
	return scaled({ state, empire, row, amounts: row.cost, modifier: "edict-cost" })
}

function upkeep({ state, empire, row }: RowRef): Record<string, number> {
	return scaled({ state, empire, row, amounts: row.upkeep, modifier: "edict-upkeep" })
}

function unityUpkeep({ state, empire }: EmpireRef): number {
	return state.edicts[empire]!.active.reduce((sum, id) => sum + (upkeep({ state, empire, row: ROWS.get(id)! }).unity ?? 0), 0)
}

function covered({ state, empire, row }: RowRef): boolean {
	const own = upkeep({ state, empire, row })
	return unityUpkeep({ state, empire }) + (own.unity ?? 0) <= fund({ state, empire })
}

function context({ state, empire }: EmpireRef): EmpireContext {
	return { ...OFFERS.context({ state, empire }), stockpile: state.stockpiles[empire]!.resources, edicts: state.edicts[empire]!.active }
}

function shown({ state, empire, row }: RowRef): boolean {
	return CONDITIONS.evaluate({ predicate: row.potential, context: context({ state, empire }) })
}

function allowed({ state, empire, row }: RowRef): boolean {
	return CONDITIONS.evaluate({ predicate: row.allow, context: context({ state, empire }) })
}

function affordable({ state, empire, row }: RowRef): boolean {
	const stock = state.stockpiles[empire]!
	return Object.entries(cost({ state, empire, row })).every(([resource, amount]) => stock.resources[resource as ResourceId] >= amount)
}

function enactable({ state, empire }: EmpireRef): EdictRow[] {
	const active = state.edicts[empire]!.active
	return TABLE.edicts.filter((row) => !active.includes(row.id) && shown({ state, empire, row }) && allowed({ state, empire, row }))
}

function validate({ state, command }: EdictParams): EdictResult {
	const ledger = state.edicts[command.empire]
	if (ledger === undefined) return { accepted: false, reason: "invalid-empire" }
	const row = ROWS.get(command.edict)
	if (row === undefined) return { accepted: false, reason: "unknown-edict" }
	const { empire } = command
	if (command.kind === "revoke-edict") {
		return ledger.active.includes(row.id) ? { accepted: true } : { accepted: false, reason: "edict-not-active" }
	}
	if (ledger.active.includes(row.id)) return { accepted: false, reason: "edict-active" }
	if (!shown({ state, empire, row })) return { accepted: false, reason: "edict-unavailable" }
	if (!allowed({ state, empire, row })) return { accepted: false, reason: "edict-not-allowed" }
	return affordable({ state, empire, row }) ? { accepted: true } : { accepted: false, reason: "unaffordable" }
}

function refreshUpkeep({ state, empire }: EmpireRef): void {
	const stock = state.stockpiles[empire]!
	stock.edictUpkeep = RESOURCE_STOCK.zero()
	for (const id of state.edicts[empire]!.active) {
		const row = ROWS.get(id)!
		for (const [resource, amount] of Object.entries(upkeep({ state, empire, row }))) stock.edictUpkeep[resource as ResourceId] += amount
	}
	stock.edictUpkeep.unity = Math.max(0, stock.edictUpkeep.unity - fund({ state, empire }))
}

function apply({ state, command }: EdictParams): void {
	const { empire } = command
	const ledger = state.edicts[empire]!
	if (command.kind === "revoke-edict") {
		ledger.active = ledger.active.filter((id) => id !== command.edict)
	} else {
		const stock = state.stockpiles[empire]!
		const row = ROWS.get(command.edict)!
		for (const [resource, amount] of Object.entries(cost({ state, empire, row }))) stock.resources[resource as ResourceId] -= amount
		ledger.active.push(row.id)
	}
	refreshUpkeep({ state, empire })
}

function unpaid({ state, empire, resource }: UnpaidParams): boolean {
	const stock = state.stockpiles[empire]!
	if (stock.edictUpkeep[resource as ResourceId] <= 0) return false
	if (resource in stock.deficits) return stock.deficits[resource as keyof typeof stock.deficits]
	return stock.resources[resource as ResourceId] <= 0 && stock.net[resource as ResourceId] < 0
}

function dearestUnpaid({ state, empire }: EmpireRef): string | undefined {
	let pick: string | undefined
	let top = -1
	for (const id of state.edicts[empire]!.active) {
		const row = ROWS.get(id)!
		const amounts = upkeep({ state, empire, row })
		if (!Object.keys(amounts).some((resource) => unpaid({ state, empire, resource }))) continue
		const price = Object.values(amounts).reduce((sum, amount) => sum + amount, 0)
		if (price >= top) {
			top = price
			pick = id
		}
	}
	return pick
}

function month({ state }: StepParams): void {
	state.edicts.forEach((ledger, empire) => {
		const revoked = dearestUnpaid({ state, empire })
		if (revoked !== undefined) {
			ledger.active = ledger.active.filter((id) => id !== revoked)
			COMMAND_LOG.record({ state, entry: { day: state.day, kind: "revoke-edict", accepted: true, reason: "unpaid", command: { kind: "revoke-edict", empire, edict: revoked } } })
		}
		refreshUpkeep({ state, empire })
	})
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const ledger = state.edicts[scope.empire]
	if (ledger === undefined) return {}
	const sum: Record<string, number> = {}
	for (const id of ledger.active) {
		for (const [key, value] of Object.entries(EFFECTS.get(id) ?? {})) sum[key] = (sum[key] ?? 0) + value
	}
	return sum as ModifierSet
}

function seed({ state }: StepParams): void {
	state.edicts = state.species.map(() => empty())
}

function addEmpire({ state }: StepParams): void {
	state.edicts.push(empty())
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Edicts", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const EDICTS = {
	addEmpire,
	registration,
	validate,
	apply,
	fund,
	covered,
	cost,
	upkeep,
	enactable,
	affordable,
}
