import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_MEGASTRUCTURES } from "@/model/starreach/ai/megastructures"
import { AI_STARBASE_ROLES } from "@/model/starreach/ai/starbases/roles"
import type {
	AttemptParams,
	BodyParams,
	CommandCostParams,
	EmpireParams,
	MatchParams,
	PriorityParams,
	RingStepParams,
	SiteWeightParams,
	SystemRef,
} from "@/model/starreach/ai/starbases/rings/types"
import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import { COMMANDS } from "@/model/starreach/commands"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records"
import { TABLES } from "@/model/starreach/tables"
import type { RingTypeRow } from "@/model/starreach/tables/types"
import { PROJECTS } from "@/model/starreach/territory/projects"

const TABLE = TABLES.rings()
const CONSTANTS = TABLE.constants[0]
const FAMILY = "orbital-ring"
const HABITATION = "ring-habitation"
const TYPES = new Map<string, RingTypeRow>(TABLE.ringTypes.map((row) => [row.id, row]))

function colonyOf({ state, body }: BodyParams): Colony {
	return state.colonies.find((colony) => colony.body === body)!
}

function typeOf({ ring }: Pick<RingStepParams, "ring">): RingTypeRow {
	const planned = ring.modules.includes(HABITATION) || ring.queue.some((order) => order.target === HABITATION)
	return TYPES.get(planned ? "habitation" : "generic")!
}

function matched({ state, colony, match }: MatchParams): boolean {
	const designation = SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.designation ?? ""
	return match.designations.includes(designation) || match.buildings.some((id) => colony.buildings.some((built) => built.id === id))
}

function priority({ state, ring, entry, kind }: PriorityParams): number {
	const colony = colonyOf({ state, body: ring.body })
	let value = entry.base
	for (const match of entry.matches) if (matched({ state, colony, match })) value += match.add
	if (kind === "module" && COLONY.freeSlots({ state, colony: colony.id }) <= CONSTANTS.aiFreeDistrictLimit) value *= entry.freeDistrictFactor
	return value
}

function costOf({ ring, command }: CommandCostParams): Record<string, number> {
	if (command.kind === "build-ring-module") return STARBASE_CATALOG.module({ id: command.module })!.cost
	if (command.kind === "build-ring-building") return STARBASE_CATALOG.building({ id: command.building })!.cost
	return STARBASE_CATALOG.ladder({ starbase: ring })[ring.level + 1]!.cost
}

function attempt({ state, empire, ring, command }: AttemptParams): boolean {
	if (!AI_BUDGET.affords({ state, empire, category: "starbases", cost: costOf({ ring, command }) })) return false
	if (!COMMANDS.validate({ state, command }).accepted) return false
	return AI_BUDGET.apply({ state, command, category: "starbases" }).accepted
}

function equip({ state, empire, ring }: RingStepParams): boolean {
	const type = typeOf({ ring })
	const colony = colonyOf({ state, body: ring.body })
	const hungry = COLONY.freeSlots({ state, colony: colony.id }) <= CONSTANTS.aiFreeDistrictLimit
	for (const entry of type.modules) {
		const ranked = priority({ state, ring, entry, kind: "module" })
		if (ranked <= 0 || (entry.id === HABITATION && ring.modules.includes(HABITATION) && !hungry)) continue
		if (attempt({ state, empire, ring, command: { kind: "build-ring-module", empire, body: ring.body, module: entry.id } })) return true
	}
	const items = type.buildings.map((entry) => ({ id: entry.id, priority: priority({ state, ring, entry, kind: "building" }) })).filter((item) => item.priority > 0)
	for (const item of AI_STARBASE_ROLES.rank({ state, items })) {
		if (attempt({ state, empire, ring, command: { kind: "build-ring-building", empire, body: ring.body, building: item.id } })) return true
	}
	return attempt({ state, empire, ring, command: { kind: "upgrade-ring", empire, body: ring.body } })
}

function neighbors({ state, system }: SystemRef): number[] {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return Array.from(laneAdjList.subarray(laneAdjOffset[system]!, laneAdjOffset[system + 1]!))
}

function popAmount(colony: Colony): number {
	return colony.groups.reduce((sum, group) => sum + group.count, 0)
}

function siteWeight({ state, empire, colony }: SiteWeightParams): number {
	const { homes, systemOwner } = state.galaxy
	const around = neighbors({ state, system: colony.system })
	let weight = CONSTANTS.aiBaseWeight
	if (homes[empire] === colony.system) weight *= CONSTANTS.capitalSystemFactor
	if (around.some((other) => systemOwner[other]! >= 0 && homes[systemOwner[other]!] === other)) weight *= CONSTANTS.neighborCapitalFactor
	if (around.some((other) => systemOwner[other]! >= 0 && systemOwner[other] !== empire)) weight *= CONSTANTS.foreignNeighborFactor
	if (popAmount(colony) >= CONSTANTS.aiBigPopAmount && !RING_RECORDS.ofBody({ state, body: colony.body })) weight *= CONSTANTS.bigPopFactor
	return weight
}

function pending({ state, empire }: EmpireParams): boolean {
	return state.megastructures.sites.some((site) => site.empire === empire && site.family === FAMILY && site.target !== "")
}

function found({ state, empire }: EmpireParams): boolean {
	if (pending({ state, empire })) return false
	const stage = MEGASTRUCTURES.entryStages(FAMILY).find((row) => MEGASTRUCTURES.unlocked({ state, empire, stage: row }))
	if (stage === undefined || !AI_MEGASTRUCTURES.funded({ state, empire, category: "megastructures", cost: MEGASTRUCTURES.costOf({ state, empire, stage }) })) return false
	const ships = PROJECTS.idleShips({ state, empire, role: "construction" })
	if (ships.length < AI_MEGASTRUCTURES.SPARE_SHIPS) return false
	const sites = MEGASTRUCTURE_SITES.candidates({ state, empire, family: FAMILY })
		.map((site) => ({ site, colony: colonyOf({ state, body: site.body }) }))
		.filter((entry) => popAmount(entry.colony) >= CONSTANTS.aiMinPopAmount)
		.sort((a, b) => siteWeight({ state, empire, colony: b.colony }) - siteWeight({ state, empire, colony: a.colony }) || a.site.body - b.site.body)
	for (const { site } of sites) {
		for (const ship of ships) {
			const command = { kind: "build-megastructure", empire, ship: ship.id, family: FAMILY, system: site.system, body: site.body } as const
			if (!COMMANDS.validate({ state, command }).accepted) continue
			AI_BUDGET.apply({ state, command, category: "megastructures" })
			return true
		}
	}
	return false
}

function step({ state, empire }: EmpireParams): boolean {
	for (const ring of RING_RECORDS.ofEmpire({ state, empire })) if (equip({ state, empire, ring })) return true
	return found({ state, empire })
}

export const AI_RINGS = { step }
