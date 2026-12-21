import { GRAPH } from "@/model/shared/graph"
import { DECISIONS } from "@/model/starreach/sectors/decisions"
import { DESIGNATIONS } from "@/model/starreach/sectors/designations"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import type { AssignSystemsParams, EmpireRef, ReuseParams, Sector } from "@/model/starreach/sectors/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const SECTOR_JUMPS = 5
const SECTOR_CAPITAL_TIER = 2
const SCORES = new Map(TABLES.sectorTypes().sectorTypes.map((row) => [row.id, row.systemScore]))
const CORE_SCORE = SCORES.get("core")!
const OUTER_SCORE = SCORES.get("outer")!

function coreCapital({ state, empire }: EmpireRef): number {
	return state.colonies.find((colony) => colony.empire === empire)?.id ?? -1
}

function capitalsOf({ state, empire }: EmpireRef): number[] {
	const core = coreCapital({ state, empire })
	return state.colonies
		.filter((colony) => colony.empire === empire && colony.id !== core && colony.capitalTier >= SECTOR_CAPITAL_TIER)
		.map((colony) => colony.id)
}

function reuseOrCreate({ state, empire, previous, capital, core }: ReuseParams): Sector {
	const sector = previous.find((entry) => entry.empire === empire && entry.core === core && (core || entry.capital === capital))
	if (sector !== undefined) {
		sector.capital = capital
		sector.systems = []
		return sector
	}
	const created: Sector = { id: state.sectors.nextId, empire, core, capital, systems: [] }
	state.sectors.nextId += 1
	return created
}

function assignSystems({ state, empire, sectors }: AssignSystemsParams): void {
	const { galaxy } = state
	const graph = { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }
	const reach = sectors.map((sector) => {
		const capital = state.colonies[sector.capital]
		return capital === undefined ? undefined : GRAPH.bfs({ graph, sources: [capital.system], maxHops: SECTOR_JUMPS }).dist
	})
	const core = sectors.findIndex((sector) => sector.core)
	for (let system = 0; system < galaxy.systemCount; system++) {
		if (galaxy.systemOwner[system] !== empire) continue
		let best = core
		let bestDistance = Number.POSITIVE_INFINITY
		let bestScore = CORE_SCORE
		sectors.forEach((sector, index) => {
			const distance = reach[index]?.[system] ?? -1
			if (distance < 0) return
			const score = sector.core ? CORE_SCORE : OUTER_SCORE
			if (distance < bestDistance || (distance === bestDistance && score > bestScore)) {
				best = index
				bestDistance = distance
				bestScore = score
			}
		})
		const owner = sectors[best]!
		owner.systems.push(system)
		state.sectors.systemSector[system] = owner.id
	}
}

function rebuild({ state }: StepParams): void {
	const previous = state.sectors.list
	state.sectors.systemSector.fill(-1)
	const kept: Sector[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		const sectors = [reuseOrCreate({ state, empire, previous, capital: coreCapital({ state, empire }), core: true })]
		for (const capital of capitalsOf({ state, empire })) sectors.push(reuseOrCreate({ state, empire, previous, capital, core: false }))
		assignSystems({ state, empire, sectors })
		kept.push(...sectors)
	}
	state.sectors.list = kept
}

function month(params: StepParams): void {
	SECTOR_RECORDS.sync(params)
	rebuild(params)
	DECISIONS.month(params)
	DESIGNATIONS.month(params)
}

function seed({ state }: StepParams): void {
	state.sectors = SECTOR_RECORDS.empty({ systemCount: state.galaxy.systemCount })
	month({ state })
}

const registration: DomainRegistration = {
	modifierSources: [
		{ label: "Designations", source: DESIGNATIONS.modifierSource },
		{ label: "Decisions", source: DECISIONS.modifierSource },
	],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const SECTORS = { SECTOR_JUMPS, SECTOR_CAPITAL_TIER, registration, month, rebuild }
