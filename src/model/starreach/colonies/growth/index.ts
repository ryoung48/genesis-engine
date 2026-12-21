import { MATH } from "@/model/shared/math/core"
import { COLONY } from "@/model/starreach/colonies"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { COLONY_FEATURES } from "@/model/starreach/colonies/features"
import type {
	AssemblyParams,
	BrakedParams,
	GrowColonyParams,
	GrowthPlan,
	AssemblyTermsParams,
	HaltParams,
	HabitabilityParams,
} from "@/model/starreach/colonies/growth/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { SPECIES } from "@/model/starreach/species"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import type { HabitabilityParams as SpeciesHabitability, HabitabilityShift } from "@/model/starreach/generation/habitability/types"
import type { ExplainLine, ModifierQuery, ModifierSet, ModifierSource } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.economy().constants[0]
const LOW_HABITABILITY = CONSTANTS.lowHabitability

function shiftOf({ state, colony }: Pick<HabitabilityParams, "state" | "colony">): HabitabilityShift {
	const mods = MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }) as Record<string, number | undefined>
	return { tolerance: mods["habitability"] ?? 0, floor: mods["habitability-floor"] ?? 0, ceil: mods["habitability-ceil"] ?? 0 }
}

function speciesInput({ state, colony, group }: HabitabilityParams): SpeciesHabitability | undefined {
	const species = state.species[group.speciesId]
	if (!species) return undefined
	return {
		species,
		planetClass: state.worlds.bodies.classId[colony.body]!,
		homeworld: group.speciesId === colony.empire && state.worlds.bodies.homeEmpire[colony.body] === colony.empire,
		shift: shiftOf({ state, colony }),
	}
}

function featureTerm({ state, colony }: Pick<HabitabilityParams, "state" | "colony">): number {
	return COLONY_FEATURES.ofBody({ state, body: colony.body }).habitability ?? 0
}

function classTerm({ state, colony }: Pick<HabitabilityParams, "state" | "colony">): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: colony.empire } })
	return mods[`habitability:${state.worlds.bodies.classId[colony.body]!}`] ?? 0
}

function habitability(params: HabitabilityParams): number {
	const input = speciesInput(params)
	if (input === undefined) return 0
	const base = SPECIES_HABITABILITY.of(input)
	const bonus = classTerm(params)
	if (base <= 0 && bonus <= 0) return 0
	const bounds = SPECIES_HABITABILITY.bounds(input)
	return MATH.clamp({ value: base + featureTerm(params) + bonus, lo: bounds.floor, hi: bounds.ceil })
}

function habitabilityTerms(params: HabitabilityParams): ExplainLine[] {
	const input = speciesInput(params)
	if (input === undefined || (SPECIES_HABITABILITY.of(input) <= 0 && classTerm(params) <= 0)) return []
	const lines = SPECIES_HABITABILITY.terms(input)
	const feature = featureTerm(params)
	if (feature !== 0) lines.push({ source: "Planet features", kind: "term", value: feature })
	const technology = classTerm(params)
	if (technology !== 0) lines.push({ source: "Planet class bonuses", kind: "term", value: technology })
	const raw = lines.reduce((sum, line) => sum + line.value, 0)
	const clamp = habitability(params) - raw
	if (Math.abs(clamp) > 1e-12) lines.push({ source: "Limits", kind: "clamp", value: clamp })
	return lines
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "group") return {}
	const colony = state.colonies[scope.colony]
	const group = colony?.groups.find((entry) => entry.speciesId === scope.species)
	if (colony === undefined || group === undefined) return {}
	const shortfall = 1 - habitability({ state, colony, group })
	return {
		"pop-growth": LOW_HABITABILITY.growth * shortfall,
		"job-output:all": LOW_HABITABILITY.workforce * shortfall,
		"amenities-use": LOW_HABITABILITY.amenitiesUse * shortfall,
		"pop-upkeep": LOW_HABITABILITY.upkeep * shortfall,
	}
}

function unemployedBraked({ colony }: BrakedParams): boolean {
	return colony.report.unemployed.reduce((sum, count) => sum + count, 0) >= CONSTANTS.unemployedNoGrowthShare * colony.report.pops
}

function housingDemand({ state, colony }: GrowColonyParams) {
	const housing = COLONY.housing({ state, colony: colony.id })
	const base = COLONY.modifiers({ state, colony: colony.id })
	const uses = colony.groups.map((group) => {
		const mods = COLONY.groupMods({ state, colony, group, base }) as Record<string, number | undefined>
		return { mods, use: COLONY.housingUse({ mods }) }
	})
	let used = 0
	colony.groups.forEach((group, index) => {
		used += group.count * uses[index]!.use
	})
	return { housing, used, uses }
}

function assemblyAmount({ state, colony, points }: AssemblyParams): number {
	const { housing, used } = housingDemand({ state, colony })
	const rules = GESTALT.CONSTANTS
	if (used >= housing * rules.overcrowdingNoAssembly && used - housing >= rules.overcrowdingNoAssemblyAbsolute) {
		return rules.assemblyWhenOvercrowded
	}
	return points
}

function halt({ state, colony, used, ceiling, housing, grown }: HaltParams): string {
	if (COLONY.developing({ colony })) return "Colony still developing"
	if (state.stockpiles[colony.empire]!.deficits.food) return "Food deficit"
	if (unemployedBraked({ colony })) return "Too many unemployed pops"
	if (used <= 0 || (used >= ceiling && used - housing >= CONSTANTS.overcrowdingNoGrowthAbsolute)) return "Overcrowded"
	if (grown <= 0) return "No growing species"
	return ""
}

function plan({ state, colony }: GrowColonyParams): GrowthPlan {
	const { housing, used, uses } = housingDemand({ state, colony })
	const ceiling = housing * CONSTANTS.overcrowdingNoGrowth
	const effective = Math.max(used, CONSTANTS.growthMinPops)
	const logistic = Math.max(CONSTANTS.growthFloor * CONSTANTS.growthRate * effective, CONSTANTS.growthRate * effective * (1 - used / housing))
	const buildings = BUILDINGS.growthPoints({ state, colony })
	const rate = logistic + buildings
	const assembled = colony.groups.map((group) => SPECIES.assembled({ state, empire: colony.empire, species: group.speciesId }) || GESTALT.assembles({ state, empire: colony.empire, species: group.speciesId }))
	let grown = 0
	colony.groups.forEach((group, index) => {
		if (!assembled[index]) grown += group.count * uses[index]!.use
	})
	const shares = colony.groups.map((group, index) => (assembled[index] || grown <= 0 ? 0 : (group.count * uses[index]!.use) / grown))
	const additions = colony.groups.map((group, index) => {
		if (assembled[index] || grown <= 0) return 0
		const { mods, use } = uses[index]!
		const founder = group.speciesId === colony.empire ? (mods["founder-growth"] ?? 0) : 0
		const growth = 1 + (mods["pop-growth"] ?? 0) + founder
		return (shares[index]! * Math.max(0, growth) * rate) / use
	})
	let extra = 0
	additions.forEach((added, index) => {
		extra += added * uses[index]!.use
	})
	const room = Math.max(0, ceiling - used)
	return { halt: halt({ state, colony, used, ceiling, housing, grown }), logistic, buildings, shares, additions, extra, scale: extra > room ? room / extra : 1 }
}

function housingUsed({ state, colony }: GrowColonyParams): number {
	return housingDemand({ state, colony }).used
}

function assemblyPoints({ state, colony, terms }: AssemblyTermsParams): number {
	const speed = COLONY.modifiers({ state, colony: colony.id })["assembly-speed"] ?? 0
	return MODIFIERS.sumOf(terms) * Math.max(0, 1 + speed)
}

function explainAssembly({ state, colony, terms }: AssemblyTermsParams): ExplainLine[] {
	const lines = MODIFIERS.scale({ lines: terms, factors: COLONY.explainColony({ state, colony, key: "assembly-speed" }) })
	if (COLONY.developing({ colony })) return [...lines, { source: "Halted: Colony still developing", kind: "clamp", value: -MODIFIERS.sumOf(lines) }]
	const amount = assemblyAmount({ state, colony, points: assemblyPoints({ state, colony, terms }) })
	if (amount !== MODIFIERS.sumOf(lines) && amount === GESTALT.CONSTANTS.assemblyWhenOvercrowded) return [...lines, { source: "Halted: Overcrowded", kind: "clamp", value: amount - MODIFIERS.sumOf(lines) }]
	return MODIFIERS.balance({ lines, total: amount })
}

function growColony({ state, colony }: GrowColonyParams): void {
	const found = plan({ state, colony })
	if (found.halt !== "") return
	colony.groups.forEach((group, index) => {
		group.count += found.additions[index]! * found.scale
	})
	SHROUD_OBJECTIVES.count({ state, empire: colony.empire, objective: "grow-pop", amount: found.extra * found.scale })
}

function grows({ state, colony }: GrowColonyParams): boolean {
	return plan({ state, colony }).shares.some((share) => share > 0)
}

function explainGrowth({ state, colony }: GrowColonyParams): ExplainLine[] {
	const found = plan({ state, colony })
	const base: ExplainLine[] = [{ source: "Base (pops and free housing)", kind: "base", value: found.logistic }]
	if (found.buildings !== 0) base.push({ source: "Buildings", kind: "term", value: found.buildings })
	const factors = colony.groups.flatMap((group, index) => {
		const share = found.shares[index]!
		if (share <= 0) return []
		const founder = group.speciesId === colony.empire ? COLONY.explainGroup({ state, colony, group, key: "founder-growth" }) : []
		return [...COLONY.explainGroup({ state, colony, group, key: "pop-growth" }), ...founder].map((line) => ({ ...line, value: line.value * share }))
	})
	const lines = MODIFIERS.scale({ lines: base, factors })
	const pops = found.additions.reduce((sum, added) => sum + added, 0)
	const housed = MODIFIERS.sumOf(lines)
	if (Math.abs(pops - housed) > 1e-9) lines.push({ source: "Housing use per pop", kind: "term", value: pops - housed })
	if (found.halt !== "") return [...lines, { source: `Halted: ${found.halt}`, kind: "clamp", value: -MODIFIERS.sumOf(lines) }]
	return MODIFIERS.balance({ lines, total: pops * found.scale })
}

function month({ state }: StepParams): void {
	for (const colony of state.colonies) {
		growColony({ state, colony })
		MODIFIERS.invalidate()
	}
}

export const GROWTH = { month, habitability, habitabilityTerms, unemployedBraked, assemblyAmount, assemblyPoints, housingUsed, explainAssembly, grows, explainGrowth, modifierSource: modifierSource satisfies ModifierSource }
