import { GROWTH } from "@/model/starreach/colonies/growth"
import { TEXT } from "@/model/shared/text"
import { CRIME } from "@/model/starreach/crime"
import { GESTALT_ASSEMBLY } from "@/model/starreach/empire-types/gestalt/assembly"
import { POPS } from "@/model/starreach/pops"
import { ECONOMY } from "@/model/starreach/economy"
import { ECONOMY_EXPLAIN } from "@/model/starreach/economy/explain"
import type { ResourceId } from "@/model/starreach/economy/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { ExplainAnswer, ExplainKey, ExplainQuery, FoldParams } from "@/model/starreach/explain/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine, JobId, ModifierKey } from "@/model/starreach/modifiers/types"
import { COST } from "@/model/starreach/research/cost"
import { RESEARCH } from "@/model/starreach/research"
import { STABILITY } from "@/model/starreach/stability"
import { NAVAL } from "@/model/starreach/starbases/naval"

const TOOLTIP_MAX_LINES = 12
const ITEMIZED: ReadonlySet<ExplainKey> = new Set(["pop-count", "organic-pop-growth", "pop-assembly", "crime-level", "deviancy-level"])

function resourceOf(key: ExplainKey): ResourceId | undefined {
	return key.startsWith("income:") ? (key.slice("income:".length) as ResourceId) : undefined
}

function jobOf(key: ExplainKey): JobId | undefined {
	if (!key.startsWith("job-output:")) return undefined
	const job = key.slice("job-output:".length) as JobId
	return ECONOMY.JOBS.has(job) ? job : undefined
}

function empireLines({ state, scope, key }: ExplainQuery): ExplainLine[] | undefined {
	if (scope.kind !== "empire" || state.stockpiles[scope.empire] === undefined) return undefined
	const resource = resourceOf(key)
	if (resource !== undefined) return ECONOMY_EXPLAIN.income({ state, empire: scope.empire, resource })
	if (key === "empire-size") return COST.explainSize({ state, empire: scope.empire })
	if (key === "naval-cap") return NAVAL.explainCap({ state, empire: scope.empire })
	if (key === "fleet-power") return RELATIONS.explainStrength({ state, empire: scope.empire })
	return undefined
}

function colonyLines({ state, scope, key }: ExplainQuery): ExplainLine[] | undefined {
	if (scope.kind !== "colony") return undefined
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return []
	if (key === "stability") return STABILITY.explainStability({ state, colony })
	if (key === "happiness") return STABILITY.explainHappiness({ state, colony })
	if (key === "amenities") return STABILITY.explainAmenities({ state, colony })
	if (key === "amenities-use") return STABILITY.explainUse({ state, colony })
	if (key === "pop-count") return colony.groups.map((group) => ({ source: `${state.species[group.speciesId]!.name} (${TEXT.words(group.stratum)})`, kind: "term" as const, value: group.count }))
	if (key === "organic-pop-growth") return GROWTH.explainGrowth({ state, colony })
	if (key === "pop-assembly") return state.empireTypes[colony.empire]!.kind === "machine" ? GESTALT_ASSEMBLY.explain({ state, colony }) : POPS.explainAssembly({ state, colony })
	if (key === "crime-level" || key === "deviancy-level") return CRIME.explain({ state, colony })
	return undefined
}

function groupLines({ state, scope, key }: ExplainQuery): ExplainLine[] | undefined {
	if (scope.kind !== "group") return undefined
	const job = jobOf(key)
	if (key !== "habitability" && job === undefined) return undefined
	const colony = state.colonies[scope.colony]
	const group = colony?.groups.find((entry) => entry.speciesId === scope.species && entry.ethic === scope.ethic)
	if (colony === undefined || group === undefined) return []
	if (job !== undefined) return ECONOMY_EXPLAIN.jobOutput({ state, colony, group, job })
	return GROWTH.habitabilityTerms({ state, colony, group })
}

function areaLines({ state, scope, key }: ExplainQuery): ExplainLine[] | undefined {
	if (scope.kind !== "area" || key !== "research-speed") return undefined
	return RESEARCH.explainSpeed({ state, empire: scope.empire, area: scope.area })
}

function raw(query: ExplainQuery): ExplainLine[] {
	const derived = empireLines(query) ?? colonyLines(query) ?? groupLines(query) ?? areaLines(query)
	if (derived !== undefined) return derived
	return MODIFIERS.explain({ state: query.state, scope: query.scope, key: query.key as ModifierKey })
}

function merge(lines: readonly ExplainLine[]): ExplainLine[] {
	const merged = new Map<string, ExplainLine>()
	for (const line of lines) {
		const id = `${line.kind}|${line.source}`
		const found = merged.get(id)
		if (found === undefined) merged.set(id, { ...line })
		else found.value += line.value
	}
	return [...merged.values()].filter((line) => line.value !== 0)
}

function fold({ lines, max }: FoldParams): ExplainLine[] {
	const sorted = [...lines].sort((a, b) => Math.abs(b.value) - Math.abs(a.value) || a.source.localeCompare(b.source))
	if (sorted.length <= max) return sorted
	const shown = sorted.slice(0, max - 1)
	const rest = sorted.slice(max - 1)
	return [...shown, { source: "Other", kind: "term", value: MODIFIERS.sumOf(rest) }]
}

function lines(query: ExplainQuery): ExplainLine[] {
	return merge(raw(query))
}

function answer(query: ExplainQuery): ExplainAnswer {
	const all = lines(query)
	return { scope: query.scope, key: query.key, lines: ITEMIZED.has(query.key) ? all : fold({ lines: all, max: TOOLTIP_MAX_LINES }), total: MODIFIERS.sumOf(all) }
}

export const EXPLAIN = { TOOLTIP_MAX_LINES, lines, fold, answer }
