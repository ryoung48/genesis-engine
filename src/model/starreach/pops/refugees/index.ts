import { GRAPH } from "@/model/shared/graph"
import { COLONY } from "@/model/starreach/colonies"
import { GROWTH } from "@/model/starreach/colonies/growth"
import type { PopGroup } from "@/model/starreach/colonies/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { POPS } from "@/model/starreach/pops"
import type { AcceptParams, ArriveParams, AttractionParams, Candidate, ColonyRef, DestinationRef, SettleParams } from "@/model/starreach/pops/refugees/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const EXT = TABLES.speciesExt()
const C = EXT.constants[0]
const DEFAULTS = EXT.defaultRights
const ALLOWED_FLAG = "refugees-allowed"
const CITIZENS_FLAG = "refugees-only-citizens"
const MIN_BATCH = 1e-6

function accepts({ state, to, species }: AcceptParams): boolean {
	if (EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[to]! })) return false
	const flags = state.policies[to]?.flags ?? []
	if (flags.includes(ALLOWED_FLAG)) return true
	return flags.includes(CITIZENS_FLAG) && POPS.rightsOf({ state, empire: to, species })?.citizenship === "full"
}

function attraction({ state, empire }: AttractionParams): number {
	return (MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>)["refugee-attraction"] ?? 0
}

function freeHousing({ state, colony }: ColonyRef): number {
	return COLONY.housing({ state, colony: colony.id }) - COLONY.totalPops({ groups: colony.groups })
}

function candidates({ state, batch, system }: DestinationRef): Candidate[] {
	const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
	const { dist } = GRAPH.bfs({ graph, sources: [system], maxHops: C.refugeeRange })
	const fake: PopGroup = { speciesId: batch.species, stratum: "full", ethic: "", count: 0 }
	const found: Candidate[] = []
	for (const colony of state.colonies) {
		if (colony.empire === batch.empire || COLONY.developing({ colony }) || dist[colony.system]! < 0 || !accepts({ state, to: colony.empire, species: batch.species })) continue
		const free = freeHousing({ state, colony })
		const score = Math.max(0, 1 + attraction({ state, empire: colony.empire })) * free * GROWTH.habitability({ state, colony, group: fake })
		if (free > 0 && score > 0) found.push({ colony, score })
	}
	return found.sort((a, b) => b.score - a.score || a.colony.id - b.colony.id)
}

function arrive({ state, batch, colony, count }: ArriveParams): void {
	const known = POPS.rightsOf({ state, empire: colony.empire, species: batch.species })
	const rights = known ?? POPS.ensureRights({ state, empire: colony.empire, species: batch.species })
	if (known === undefined) {
		rights.citizenship = DEFAULTS.citizenship as typeof rights.citizenship
		rights.livingStandard = DEFAULTS.livingStandard as typeof rights.livingStandard
	}
	POPS.addGroup({ state, colony: colony.id, speciesId: batch.species, ethic: batch.ethic, count })
	state.refugees.flows.push({ day: state.day, from: batch.empire, to: colony.empire, species: batch.species, count })
	if (state.refugees.flows.length > C.refugeeLogCap) state.refugees.flows.splice(0, state.refugees.flows.length - C.refugeeLogCap)
}

function settle({ state, batch }: SettleParams): void {
	let remaining = batch.count
	for (const { colony } of candidates({ state, batch, system: batch.system })) {
		if (remaining < MIN_BATCH) break
		const count = Math.min(remaining, freeHousing({ state, colony }))
		if (count <= 0) continue
		arrive({ state, batch, colony, count })
		remaining -= count
	}
}

function month({ state }: StepParams): void {
	const batches = state.refugees.pending
	state.refugees.pending = []
	for (const batch of batches) settle({ state, batch })
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const REFUGEES = { registration, month }
