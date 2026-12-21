import { ARMIES } from "@/model/starreach/armies"
import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import type { EmpireJoinerParams, NeighborParams, ProgressRef, ProgressTerm, RoundParams, StageStabilityParams } from "@/model/starreach/revolts/progress/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { SITUATION } from "@/model/starreach/situations"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.unrest().constants[0]
const STARPORT = STARBASE_CATALOG.rankOf({ id: "starport" })
const CITADEL = STARBASE_CATALOG.rankOf({ id: "citadel" })

function pops(colony: Colony): number {
	return COLONY.totalPops({ groups: colony.groups })
}

function roundTo({ value, step }: RoundParams): number {
	return Math.round(value / step) * step
}

function neighbors({ state, colony, minPops, loyal }: NeighborParams): number {
	let count = 0
	for (const other of state.colonies) {
		if (other.id === colony.id || other.system !== colony.system || other.empire !== colony.empire) continue
		if (pops(other) <= minPops) continue
		const stability = other.stability.value
		if (loyal ? stability >= C.highStability : stability < C.startStability) count += 1
	}
	return count
}

function garrisonStrength({ state, colony }: ProgressRef): number {
	let health = 0
	for (const army of ARMIES.at({ state, colony: colony.id })) if (army.kind === "defense") health += army.health
	return health / C.garrisonHealthDivisor
}

function purgedPops({ state, colony }: ProgressRef): number {
	const purged = new Set<number>()
	for (const rights of state.rights) {
		if (rights.empire === colony.empire && rights.citizenship === "undesirable" && rights.purge !== "neutering") purged.add(rights.species)
	}
	let total = 0
	for (const group of colony.groups) if (purged.has(group.speciesId)) total += group.count
	return total
}

const lowStability: ProgressTerm = ({ colony }) => {
	const stability = colony.stability.value
	return stability < C.startStability ? C.lowStabilityFactor * (C.startStability - stability) : 0
}

const unemployment: ProgressTerm = ({ colony }) => {
	const idle = colony.report.unemployed.reduce((sum, count) => sum + count, 0)
	return idle >= C.unemployedThreshold ? C.unemploymentTerm : 0
}

const purging: ProgressTerm = (ref) => {
	const purged = purgedPops(ref)
	if (purged <= 0) return 0
	return C.purgeTerm + (purged >= pops(ref.colony) * C.purgeFullShare ? C.purgeFullTerm : 0)
}

const restlessNeighbors: ProgressTerm = (ref) => C.restlessNeighborTerm * neighbors({ ...ref, minPops: C.restlessNeighborMinPops, loyal: false })

const highStability: ProgressTerm = ({ colony }) => {
	const stability = colony.stability.value
	return stability > C.highStability ? -C.highStabilityFactor * (stability - C.highStability) : 0
}

const starbase: ProgressTerm = ({ state, colony }) => {
	const rank = STARBASE_RECORDS.baseAt({ state, system: colony.system })?.level ?? 0
	if (rank >= CITADEL) return C.citadelTerm
	return rank > STARPORT ? C.starbaseAboveStarportTerm : 0
}

const loyalNeighbors: ProgressTerm = (ref) => C.loyalNeighborTerm * neighbors({ ...ref, minPops: C.loyalNeighborMinPops, loyal: true })

const garrison: ProgressTerm = (ref) => {
	const excess = garrisonStrength(ref) - C.garrisonThreshold
	if (excess <= 0) return 0
	return -Math.min(C.garrisonMax, roundTo({ value: excess, step: C.garrisonRound }) / C.garrisonDivide)
}

function hasFlaggedJoiner({ state, empire }: EmpireJoinerParams): boolean {
	return state.revolts.active.some((revolt) => revolt.empire === empire && revolt.joiners.some((id) => state.colonies[id]!.empire === empire))
}

const smallPlanet: ProgressTerm = ({ state, colony }) => {
	if (pops(colony) >= C.smallPlanetPops || hasFlaggedJoiner({ state, empire: colony.empire })) return 0
	return C.smallPlanetTerm
}

const largePlanet: ProgressTerm = ({ colony }) => (pops(colony) > C.strongPlanetPops ? C.strongPlanetTerm : 0)

const joinerPlanets: ProgressTerm = ({ state, colony }) => {
	const revolt = state.revolts.active.find((entry) => entry.colony === colony.id)
	if (revolt === undefined) return 0
	const staying = revolt.joiners.filter((id) => state.colonies[id]!.empire === revolt.empire && state.colonies[id]!.stability.value < C.joinStability)
	return Math.min(C.joinerTermMax, C.joinerTerm * staying.length)
}

const TERMS: readonly ProgressTerm[] = [lowStability, unemployment, purging, restlessNeighbors, highStability, starbase, loyalNeighbors, garrison, smallPlanet, largePlanet, joinerPlanets]

function monthly(ref: ProgressRef): number {
	let total = 0
	for (const term of TERMS) total += term(ref)
	return total
}

const ROW = SITUATION.row({ type: "situation-planetary-revolt" })
const NO_CONTEXT = CONDITIONS.empire({})

function stageStability({ progress }: StageStabilityParams): number {
	const total: Record<string, number> = {}
	SITUATION.modifiers({ row: ROW, record: { progress, approach: SITUATION.defaultApproach({ row: ROW }), peak: progress }, context: () => NO_CONTEXT, archetype: "", target: true }, total)
	return total["stability"] ?? 0
}

function estimate(ref: ProgressRef): number {
	return monthly(ref) - (ref.colony.stability.value < C.startStability ? C.lowStabilityFactor * stageStability({ progress: 0 }) : 0)
}

export const REVOLT_PROGRESS = { monthly, estimate, garrisonStrength, stageStability }
