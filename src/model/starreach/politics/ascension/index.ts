import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import type { AscensionParams, AscensionResult, EmpireRef } from "@/model/starreach/politics/ascension/types"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { COST } from "@/model/starreach/research/cost"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.traditions().constants[0]
const FREE_FLAG = "free_planetary_ascension"
const VIRTUALITY_FINISHER = "virtuality-5"

function cap({ state, empire }: EmpireRef): number {
	const slots = TRADITIONS.slots({ state, empire })
	if (slots < CONSTANTS.planetAscensionStartingPoint) return 0
	const complete = slots === CONSTANTS.ascensionPerksSlots ? CONSTANTS.planetAscensionCompletionBonus : 0
	return Math.min(CONSTANTS.planetAscensionHardCap, Math.max(CONSTANTS.planetAscensionMin, slots - CONSTANTS.planetAscensionStartingPoint + 1) + complete)
}

function total({ state, empire }: EmpireRef): number {
	return state.colonies.reduce((sum, colony) => sum + (colony.empire === empire ? colony.ascensionTier : 0), 0)
}

function cost({ state, empire }: EmpireRef): number {
	if (FLAGS.value({ state, empire, flag: FREE_FLAG }) > 0) return 0
	const mult = MODIFIERS.of({ state, scope: { kind: "empire", empire } })["ascension-cost"] ?? 0
	const base = COST.empireSize({ state, empire }) * CONSTANTS.planetAscensionSprawlScale * (1 + total({ state, empire }) * CONSTANTS.planetAscensionSumScale)
	return base * Math.max(CONSTANTS.planetaryAscensionCostReductionMin, 1 + mult)
}

function validate({ state, command }: AscensionParams): AscensionResult {
	const { empire } = command
	const stock = state.stockpiles[empire]
	if (stock === undefined) return { accepted: false, reason: "invalid-empire" }
	const colony = state.colonies[command.colony]
	if (colony === undefined || colony.empire !== empire) return { accepted: false, reason: "invalid-colony" }
	const limit = cap({ state, empire })
	if (limit === 0) return { accepted: false, reason: "ascension-locked" }
	if (colony.ascensionTier >= limit) return { accepted: false, reason: "ascension-capped" }
	return stock.resources.unity >= cost({ state, empire }) ? { accepted: true } : { accepted: false, reason: "no-unity" }
}

function apply({ state, command }: AscensionParams): void {
	const { empire } = command
	state.stockpiles[empire]!.resources.unity -= cost({ state, empire })
	state.colonies[command.colony]!.ascensionTier += 1
	SHROUD_OBJECTIVES.count({ state, empire, objective: "ascend-planet", amount: 1 })
	FLAGS.clear({ state, empire, flag: FREE_FLAG })
	MODIFIERS.invalidate()
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined || colony.ascensionTier === 0) return {}
	const virtual = state.traditions[colony.empire]?.marks.includes(VIRTUALITY_FINISHER) ?? false
	const districts = virtual ? CONSTANTS.virtualityDistrictTiers.filter((tier) => colony.ascensionTier >= tier).length : 0
	return { "migration-pull": CONSTANTS.ascensionMigrationPull * colony.ascensionTier, "district-cap": districts }
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Planetary ascension", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [],
}

export const ASCENSION = { registration, cap, total, cost, validate, apply }
