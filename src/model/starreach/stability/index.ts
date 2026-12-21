import { MATH } from "@/model/shared/math/core"
import { COLONY } from "@/model/starreach/colonies"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import type { Colony } from "@/model/starreach/colonies/types"
import { ECONOMY } from "@/model/starreach/economy"
import { JOB_VARIANTS } from "@/model/starreach/economy/job-variants"
import type { FillResult } from "@/model/starreach/economy/types"
import { CRIME } from "@/model/starreach/crime"
import { CRIME_JOBS } from "@/model/starreach/crime/jobs"
import type { CrimeJobId } from "@/model/starreach/modifiers/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine, ModifierQuery, ModifierSet, ModifierSource } from "@/model/starreach/modifiers/types"
import type {
	AccumulateLineParams,
	AmenityLinesParams,
	AmenityUsersParams,
	Evaluation,
	EvaluateParams,
	AmenityTermParams,
	CategoryHappinessParams,
	ColonyStabilityParams,
	HappinessTermParams,
	GroupWeightsParams,
	HousingTermParams,
	OutputParams,
	PowerCategory,
	PowerOfParams,
	CategoryShareParams,
} from "@/model/starreach/stability/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const BASE_HAPPINESS = 0.5
const BASE_PLANET_STABILITY = 50
const MIN_PLANET_STABILITY = 0
const MAX_PLANET_STABILITY = 100
const LOW_HAPPINESS_STABILITY_EFFECT = -50
const HIGH_HAPPINESS_STABILITY_EFFECT = 30
const POP_AMENITIES_USAGE = 1
const BASE_AMENITIES_USAGE = 500
const MIN_PLANET_AMENITIES = 0.25
const MAX_PLANET_AMENITIES = 2
const AMENITIES_LOW_HAPPINESS = -0.5
const AMENITIES_HIGH_HAPPINESS = 0.2
const UNITY_DEFICIT_STABILITY = -20
const HOUSING_LOW_STABILITY = -20
const MIN_PLANET_RELATIVE_HOUSING = 0.5
const STABILITY_HIGH_OUTPUT = 0.3
const STABILITY_LOW_OUTPUT = 0.5
const LOW_PLANET_STABILITY = 25
const POWER_CATEGORIES: readonly PowerCategory[] = ["ruler", "specialist", "worker", "civilian"]

const JOBS = TABLES.economy().jobs
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const CIVILIAN_JOB = TABLES.economy().constants[0].civilianJob
const BASE_POLITICAL_POWER = TABLES.factions().constants[0].basePoliticalPower
const CATEGORY_JOBS: Record<PowerCategory, typeof JOBS> = {
	ruler: JOBS.filter((job) => job.category === "ruler"),
	specialist: JOBS.filter((job) => job.category === "specialist"),
	worker: JOBS.filter((job) => job.category === "worker" && !CRIME_JOBS.IDS.includes(job.id as CrimeJobId)),
	civilian: [],
}

function amenityLines({ state, colony, filled, unemployed, flat, kind, groupMods }: AmenityLinesParams): ExplainLine[] {
	const lines: ExplainLine[] = [{ source: "Capital", kind: "base", value: COLONY.capital({ state, colony: colony.id }).amenities }]
	lines.push(...flat)
	const civiliansHouse = EMPIRE_TYPES.holds({ state, empire: colony.empire, predicate: CIVILIAN_JOB.amenitiesWhen })
	lines.push({ source: "Unemployed", kind: "term", value: civiliansHouse ? (unemployed / POPS_PER_JOB) * CIVILIAN_JOB.amenities : 0 })
	for (const built of colony.buildings) lines.push({ source: `Building ${built.id}`, kind: "term", value: BUILDINGS.row(built.id)?.amenities ?? 0 })
	const variants = JOB_VARIANTS.amounts({ state, colony })
	for (const job of JOBS) {
		const perJob = GESTALT.jobAmenities({ kind, row: job }) + (variants.get(job.id)?.amenities ?? 0)
		if (perJob <= 0) continue
		const influential = ECONOMY.influential(job.id)
		const pops = filled[job.id]!.reduce((sum, value, index) => sum + value * (influential ? Math.max(0, 1 + (groupMods[index]!["influential-workforce"] ?? 0)) : 1), 0)
		lines.push({ source: `${job.id} jobs`, kind: "term", value: (pops / POPS_PER_JOB) * perJob })
	}
	return lines
}

function amenityUsers({ group, unemployed }: AmenityUsersParams): number {
	return Math.max(0, group.count - unemployed)
}

function amenityTerm({ ratio }: AmenityTermParams): number {
	if (ratio < 1) return (AMENITIES_LOW_HAPPINESS * (1 - ratio)) / (1 - MIN_PLANET_AMENITIES)
	return (AMENITIES_HIGH_HAPPINESS * (ratio - 1)) / (MAX_PLANET_AMENITIES - 1)
}

function noHappinessAmenityTerm({ ratio }: AmenityTermParams): number {
	const { amenitiesLow, amenitiesHigh } = GESTALT.CONSTANTS
	if (ratio < 1) return (amenitiesLow * (1 - ratio)) / (1 - MIN_PLANET_AMENITIES)
	return (amenitiesHigh * (ratio - 1)) / (MAX_PLANET_AMENITIES - 1)
}

function happinessTerm({ happiness }: HappinessTermParams): number {
	if (happiness < BASE_HAPPINESS) {
		return (LOW_HAPPINESS_STABILITY_EFFECT * (BASE_HAPPINESS - happiness)) / BASE_HAPPINESS
	}
	return (HIGH_HAPPINESS_STABILITY_EFFECT * (happiness - BASE_HAPPINESS)) / (1 - BASE_HAPPINESS)
}

function housingTerm({ housing, used }: HousingTermParams): number {
	if (used <= 0 || housing >= used) return 0
	return MATH.clamp({
		value: (HOUSING_LOW_STABILITY * (1 - housing / used)) / (1 - MIN_PLANET_RELATIVE_HOUSING),
		lo: HOUSING_LOW_STABILITY,
		hi: 0,
	})
}

function categoryShare({ filled, unemployed, group, count, category }: CategoryShareParams): number {
	if (count <= 0) return 0
	if (category === "civilian") return (unemployed[group] ?? 0) / count
	let pops = 0
	for (const job of CATEGORY_JOBS[category]) pops += filled[job.id]![group]!
	return pops / count
}

function powerOf({ mods, category }: PowerOfParams): number {
	return Math.max(BASE_POLITICAL_POWER, mods[`political-power:${category}`] ?? 0) * Math.max(0, 1 + (mods["political-power"] ?? 0))
}

function groupWeights({ filled, unemployed, group, mods }: GroupWeightsParams): Record<PowerCategory, number> {
	const pops: Record<PowerCategory, number> = { ruler: 0, specialist: 0, worker: 0, civilian: unemployed[group] ?? 0 }
	for (const job of JOBS) pops[job.category] += filled[job.id]![group]!
	const weights = { ruler: 0, specialist: 0, worker: 0, civilian: 0 }
	for (const category of POWER_CATEGORIES) weights[category] = pops[category] * powerOf({ mods, category })
	return weights
}

function categoryHappiness({ shared, mods, category }: CategoryHappinessParams): number {
	return MATH.clamp({ value: shared + (mods.happiness ?? 0) + (mods[`happiness:${category}`] ?? 0), lo: 0, hi: 1 })
}

function outputBonus({ stability }: OutputParams): number {
	if (stability >= BASE_PLANET_STABILITY) {
		return (STABILITY_HIGH_OUTPUT * (stability - BASE_PLANET_STABILITY)) / (MAX_PLANET_STABILITY - BASE_PLANET_STABILITY)
	}
	return (-STABILITY_LOW_OUTPUT * (BASE_PLANET_STABILITY - stability)) / (BASE_PLANET_STABILITY - MIN_PLANET_STABILITY)
}

const FLAT_AMENITIES_SOURCE = "Modifiers"
const SERVITUDE_PREFIX = "servitude-"

function fillOf({ state, colony }: ColonyStabilityParams): FillResult {
	return ECONOMY.fill({ colony, capacity: COLONY.capacity({ state, colony: colony.id }) })
}

function evaluate({ state, colony, fill }: EvaluateParams): Evaluation {
	const { filled, unemployed } = fill
	const base = COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>
	const deficits = state.stockpiles[colony.empire]!.deficits
	const kind = state.empireTypes[colony.empire]!.kind
	const gestalt = EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[colony.empire]! })
	const idle = gestalt ? 0 : unemployed.reduce((sum, count) => sum + count, 0)
	const flat: ExplainLine[] = [{ source: FLAT_AMENITIES_SOURCE, kind: "term", value: base["amenities-flat"] ?? 0 }]
	const groupMods = colony.groups.map(
		(group) => COLONY.groupMods({ state, colony, group, base }) as Record<string, number | undefined>,
	)
	const lines = amenityLines({ state, colony, filled: ECONOMY.withMaintenance({ state, colony, fill }), unemployed: idle, flat, kind, groupMods })
	const supply = MODIFIERS.sumOf(lines) * Math.max(0, 1 + (base.amenities ?? 0))
	let use = BASE_AMENITIES_USAGE
	let housed = 0
	colony.groups.forEach((group, index) => {
		use += amenityUsers({ group, unemployed: unemployed[index] ?? 0 }) * POP_AMENITIES_USAGE * Math.max(0, 1 + (groupMods[index]!["amenities-use"] ?? 0))
		housed += group.count * COLONY.housingUse({ mods: groupMods[index]! })
	})
	const ratio = MATH.clamp({ value: supply / use, lo: MIN_PLANET_AMENITIES, hi: MAX_PLANET_AMENITIES })
	const shared = BASE_HAPPINESS + amenityTerm({ ratio })
	let pops = 0
	let weighted = 0
	let power = 0
	const groupHappiness = colony.groups.map((group, index) => {
		const mods = groupMods[index]!
		const own = MATH.clamp({
			value:
				shared +
				(mods.happiness ?? 0) +
				POWER_CATEGORIES.reduce((sum, category) => sum + (mods[`happiness:${category}`] ?? 0) * categoryShare({ filled, unemployed, group: index, count: group.count, category }), 0),
			lo: 0,
			hi: 1,
		})
		if (!group.stratum.startsWith(SERVITUDE_PREFIX)) {
			pops += group.count
			const weights = groupWeights({ filled, unemployed, group: index, mods })
			for (const category of POWER_CATEGORIES) {
				weighted += categoryHappiness({ shared, mods, category }) * weights[category]
				power += weights[category]
			}
		}
		return own
	})
	const happiness = power > 0 ? weighted / power : MATH.clamp({ value: shared, lo: 0, hi: 1 })
	const housing = housingTerm({ housing: COLONY.housing({ state, colony: colony.id }), used: housed })
	const moodTerm = gestalt ? noHappinessAmenityTerm({ ratio }) : happinessTerm({ happiness })
	const unityDeficit = deficits.unity
	const value = MATH.clamp({
		value: BASE_PLANET_STABILITY + moodTerm + (base.stability ?? 0) + housing + (unityDeficit ? UNITY_DEFICIT_STABILITY : 0),
		lo: MIN_PLANET_STABILITY,
		hi: MAX_PLANET_STABILITY,
	})
	return { filled, lines, supply, use, ratio, unityDeficit, gestalt, housing, moodTerm, happiness, groupHappiness, groupMods, unemployed, pops, power, value }
}

function computeColony({ state, colony }: ColonyStabilityParams): void {
	const fill = fillOf({ state, colony })
	colony.report.filled = ECONOMY.totalsOf({ filled: fill.filled })
	const found = evaluate({ state, colony, fill })
	const crime = CRIME.level({ state, colony, happiness: found.groupHappiness, stability: found.value })
	colony.stability = { amenities: found.supply, use: found.use, ratio: found.ratio, happiness: found.happiness, value: COLONY.developing({ colony }) ? BASE_PLANET_STABILITY : found.value, groupHappiness: found.groupHappiness, crime, enforcerCut: colony.stability.enforcerCut }
}

function accumulate({ totals, source, value }: AccumulateLineParams): void {
	totals.set(source, (totals.get(source) ?? 0) + value)
}

function explainAmenities({ state, colony }: ColonyStabilityParams): ExplainLine[] {
	const found = evaluate({ state, colony, fill: fillOf({ state, colony }) })
	const flat = COLONY.explainColony({ state, colony, key: "amenities-flat" })
	const lines = [...found.lines.filter((line) => line.source !== FLAT_AMENITIES_SOURCE), ...flat]
	return MODIFIERS.catchUp({ lines: MODIFIERS.balance({ lines: MODIFIERS.scale({ lines, factors: COLONY.explainColony({ state, colony, key: "amenities" }) }), total: found.supply }), total: colony.stability.amenities })
}

function explainUse({ state, colony }: ColonyStabilityParams): ExplainLine[] {
	const found = evaluate({ state, colony, fill: fillOf({ state, colony }) })
	const lines: ExplainLine[] = [
		{ source: "Base usage", kind: "base", value: BASE_AMENITIES_USAGE },
		{ source: "Pops", kind: "base", value: colony.groups.reduce((sum, group, index) => sum + amenityUsers({ group, unemployed: found.gestalt ? 0 : (found.unemployed[index] ?? 0) }) * POP_AMENITIES_USAGE, 0) },
	]
	const totals = new Map<string, number>()
	for (const [index, group] of colony.groups.entries()) {
		const users = amenityUsers({ group, unemployed: found.gestalt ? 0 : (found.unemployed[index] ?? 0) })
		for (const line of COLONY.explainGroup({ state, colony, group, key: "amenities-use" })) {
			accumulate({ totals, source: line.source, value: line.value * users * POP_AMENITIES_USAGE })
		}
	}
	for (const [source, value] of totals) lines.push({ source, kind: "modifier", value })
	return MODIFIERS.catchUp({ lines: MODIFIERS.balance({ lines, total: found.use }), total: colony.stability.use })
}

function explainHappiness({ state, colony }: ColonyStabilityParams): ExplainLine[] {
	const found = evaluate({ state, colony, fill: fillOf({ state, colony }) })
	const lines: ExplainLine[] = [
		{ source: "Base", kind: "base", value: BASE_HAPPINESS },
		{ source: "Amenities", kind: "term", value: amenityTerm({ ratio: found.ratio }) },
	]
	const totals = new Map<string, number>()
	colony.groups.forEach((group, index) => {
		if (group.stratum.startsWith(SERVITUDE_PREFIX) || found.power <= 0) return
		const weights = groupWeights({ filled: found.filled, unemployed: found.unemployed, group: index, mods: found.groupMods[index]! })
		const total = POWER_CATEGORIES.reduce((sum, category) => sum + weights[category], 0)
		for (const line of COLONY.explainGroup({ state, colony, group, key: "happiness" })) accumulate({ totals, source: line.source, value: (line.value * total) / found.power })
		for (const category of POWER_CATEGORIES) {
			for (const line of COLONY.explainGroup({ state, colony, group, key: `happiness:${category}` })) accumulate({ totals, source: line.source, value: (line.value * weights[category]) / found.power })
		}
	})
	for (const [source, value] of totals) lines.push({ source, kind: "modifier", value })
	return MODIFIERS.catchUp({ lines: MODIFIERS.balance({ lines, total: found.happiness }), total: colony.stability.happiness })
}

function explainStability({ state, colony }: ColonyStabilityParams): ExplainLine[] {
	const found = evaluate({ state, colony, fill: fillOf({ state, colony }) })
	const lines: ExplainLine[] = [
		{ source: "Base", kind: "base", value: BASE_PLANET_STABILITY },
		{ source: found.gestalt ? "Amenities" : "Happiness", kind: "term", value: found.moodTerm },
		...COLONY.explainColony({ state, colony, key: "stability" }),
	]
	if (found.housing !== 0) lines.push({ source: "Housing", kind: "term", value: found.housing })
	if (found.unityDeficit) lines.push({ source: "Unity deficit", kind: "term", value: UNITY_DEFICIT_STABILITY })
	return MODIFIERS.catchUp({ lines: MODIFIERS.balance({ lines, total: found.value }), total: colony.stability.value })
}

function month({ state }: StepParams): void {
	MODIFIERS.frozen(() => {
		for (const colony of state.colonies) computeColony({ state, colony })
	})
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony: Colony | undefined = state.colonies[scope.colony]
	if (!colony) return {}
	return { "job-output:all": outputBonus({ stability: colony.stability.value }) }
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Stability", source: modifierSource satisfies ModifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const STABILITY = { LOW_PLANET_STABILITY, registration, month, modifierSource, explainAmenities, explainUse, explainHappiness, explainStability }
