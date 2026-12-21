import { CONDITIONS } from "@/model/starreach/conditions"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import type {
	EmpireRef,
	EmpireTraditions,
	FinishedParams,
	RowRef,
	TraditionParams,
	TraditionResult,
	TreeIdParams,
	TreeRef,
	VariantParams,
} from "@/model/starreach/politics/traditions/types"
import { COST } from "@/model/starreach/research/cost"
import { OFFERS } from "@/model/starreach/research/offers"
import { TREE } from "@/model/starreach/research/tree"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import type { AscensionPerk, ModifierEntry, TraditionRow, TraditionTree } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.traditions()
const CONSTANTS = TABLE.constants[0]
const TREES = new Map(TABLE.trees.map((tree) => [tree.id, tree]))
const ROWS = new Map(TABLE.traditions.map((row) => [row.id, row]))
const PERKS = new Map(TABLE.perks.map((perk) => [perk.id, perk]))

function empty(): EmpireTraditions {
	return { trees: [], taken: [], perks: [], marks: [] }
}

function ledger({ state, empire }: EmpireRef): EmpireTraditions {
	return state.traditions[empire]!
}

function count({ state, empire }: EmpireRef): number {
	const traditions = ledger({ state, empire })
	return traditions.trees.length + traditions.taken.length
}

function sprawlOverCap({ state, empire }: EmpireRef): number {
	return Math.max(0, COST.penalizedSize({ state, empire }) - TREE.constants.empireSizeBase)
}

function sizeExcess({ state, empire }: EmpireRef): number {
	return CONSTANTS.empireSizeTraditionCostPenalty * sprawlOverCap({ state, empire })
}

function sizePenalty({ state, empire }: EmpireRef): number {
	return 1 + sizeExcess({ state, empire })
}

function cost({ state, empire }: EmpireRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const base = CONSTANTS.traditionBaseCost + (CONSTANTS.traditionCostTradition * count({ state, empire })) ** CONSTANTS.traditionCostTraditionExp
	const size = 1 + sizeExcess({ state, empire }) * Math.max(0, 1 + (mods["tradition-cost:empire-size"] ?? 0))
	return base * size * Math.max(0, 1 + (mods["tradition-cost"] ?? 0))
}

function slots({ state, empire }: EmpireRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return Math.min(CONSTANTS.ascensionPerksSlots, Math.floor(mods["ascension-slots"] ?? 0))
}

function treeRow({ id }: TreeIdParams): TraditionTree {
	return TREES.get(id)!
}

function finished({ traditions, tree }: FinishedParams): boolean {
	return tree.traditions.every((id) => traditions.taken.includes(id))
}

function treeAvailable({ state, empire, tree }: TreeRef): boolean {
	const context = OFFERS.context({ state, empire })
	return (
		!ledger({ state, empire }).trees.includes(tree.id) &&
		CONDITIONS.evaluate({ predicate: tree.potential, context }) &&
		CONDITIONS.evaluate({ predicate: tree.adoptPossible, context })
	)
}

function availableTrees({ state, empire }: EmpireRef): TraditionTree[] {
	return TABLE.trees.filter((tree) => treeAvailable({ state, empire, tree }))
}

function traditionAvailable({ state, empire, row }: RowRef): boolean {
	return (
		!ledger({ state, empire }).taken.includes(row.id) &&
		CONDITIONS.evaluate({ predicate: row.possible, context: OFFERS.context({ state, empire }) })
	)
}

function nextTradition({ state, empire, tree }: TreeRef): TraditionRow | undefined {
	for (const id of tree.traditions) {
		const row = ROWS.get(id)!
		if (traditionAvailable({ state, empire, row })) return row
	}
	return undefined
}

function availablePerks({ state, empire }: EmpireRef): AscensionPerk[] {
	const context = OFFERS.context({ state, empire })
	const owned = ledger({ state, empire }).perks
	return TABLE.perks.filter((perk) => !owned.includes(perk.id) && CONDITIONS.evaluate({ predicate: perk.possible, context }))
}

function validate({ state, command }: TraditionParams): TraditionResult {
	if (state.traditions[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const traditions = ledger({ state, empire: command.empire })
	const unity = state.stockpiles[command.empire]!.resources.unity
	if (command.kind === "adopt-tradition") {
		const tree = TREES.get(command.tree)
		if (tree === undefined) return { accepted: false, reason: "unknown-tree" }
		if (traditions.trees.includes(tree.id)) return { accepted: false, reason: "tree-adopted" }
		if (!treeAvailable({ state, empire: command.empire, tree })) return { accepted: false, reason: "tree-unavailable" }
		return unity >= cost({ state, empire: command.empire }) ? { accepted: true } : { accepted: false, reason: "no-unity" }
	}
	if (command.kind === "take-tradition") {
		const row = ROWS.get(command.tradition)
		if (row === undefined) return { accepted: false, reason: "unknown-tradition" }
		if (traditions.taken.includes(row.id)) return { accepted: false, reason: "tradition-taken" }
		if (!traditions.trees.includes(row.tree)) return { accepted: false, reason: "tree-not-adopted" }
		if (!traditionAvailable({ state, empire: command.empire, row })) return { accepted: false, reason: "tradition-locked" }
		return unity >= cost({ state, empire: command.empire }) ? { accepted: true } : { accepted: false, reason: "no-unity" }
	}
	const perk = PERKS.get(command.perk)
	if (perk === undefined) return { accepted: false, reason: "unknown-perk" }
	if (traditions.perks.includes(perk.id)) return { accepted: false, reason: "perk-taken" }
	if (traditions.perks.length >= slots({ state, empire: command.empire })) return { accepted: false, reason: "no-perk-slot" }
	if (!CONDITIONS.evaluate({ predicate: perk.possible, context: OFFERS.context({ state, empire: command.empire }) })) {
		return { accepted: false, reason: "perk-unavailable" }
	}
	return { accepted: true }
}

function apply({ state, command }: TraditionParams): void {
	const { empire } = command
	const traditions = ledger({ state, empire })
	if (command.kind === "take-ascension-perk") {
		traditions.perks.push(command.perk)
		return
	}
	state.stockpiles[empire]!.resources.unity -= cost({ state, empire })
	if (command.kind === "adopt-tradition") {
		traditions.trees.push(command.tree)
		traditions.marks.push(TREES.get(command.tree)!.adoptId)
		return
	}
	const row = ROWS.get(command.tradition)!
	traditions.taken.push(row.id)
	SHROUD_OBJECTIVES.tradition({ state, empire: command.empire, tree: row.tree })
	traditions.marks.push(row.id)
	const tree = TREES.get(row.tree)!
	if (finished({ traditions, tree })) traditions.marks.push(tree.finishId)
}

function withVariants({ state, empire, entries, variants }: VariantParams): ModifierEntry[] {
	if (variants.length === 0) return entries
	const context = OFFERS.context({ state, empire })
	let result = entries
	for (const variant of variants) {
		if (!CONDITIONS.evaluate({ predicate: variant.when, context })) continue
		result = variant.mode === "add" ? [...result, ...variant.modifiers] : variant.modifiers
	}
	return result
}

function rowModifiers({ row, state, empire }: RowRef): ModifierEntry[] {
	return withVariants({ state, empire, entries: row.modifiers, variants: row.variants })
}

function modifiers({ state, empire }: EmpireRef): ModifierSet {
	return MODIFIERS.remember({ key: `traditions:${empire}`, compute: () => sum({ state, empire }) })
}

function sum({ state, empire }: EmpireRef): ModifierSet {
	const traditions = state.traditions[empire]
	if (traditions === undefined) return {}
	const entries: ModifierEntry[] = []
	for (const id of traditions.trees) {
		const tree = TREES.get(id)!
		entries.push(...withVariants({ state, empire, entries: tree.adopt, variants: tree.adoptVariants }))
		if (finished({ traditions, tree })) entries.push(...withVariants({ state, empire, entries: tree.finish, variants: tree.finishVariants }))
	}
	for (const id of traditions.taken) entries.push(...rowModifiers({ row: ROWS.get(id)!, state, empire }))
	for (const id of traditions.perks) {
		const perk = PERKS.get(id)
		if (perk !== undefined) entries.push(...withVariants({ state, empire, entries: perk.modifiers, variants: perk.variants }))
	}
	return TABLES.sumModifiers(entries) as ModifierSet
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	return modifiers({ state, empire: scope.empire })
}

function seed({ state }: StepParams): void {
	state.traditions = []
	for (let empire = 0; empire < state.species.length; empire++) state.traditions.push(empty())
}

function addEmpire({ state }: StepParams): void {
	state.traditions.push(empty())
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Traditions", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [seed],
}

export const TRADITIONS = {
	addEmpire,
	registration,
	validate,
	apply,
	cost,
	sizePenalty,
	sprawlOverCap,
	count,
	slots,
	finished,
	availableTrees,
	nextTradition,
	availablePerks,
	treeRow,
}
