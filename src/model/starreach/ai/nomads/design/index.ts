import type { ArkshipChoice, DepositCountParams, DepositCounts, DesignArkshipParams, DesignStationParams } from "@/model/starreach/ai/nomads/design/types"
import { AI_STARBASE_ROLES } from "@/model/starreach/ai/starbases/roles"
import { STARBASE_REQUIREMENTS } from "@/model/starreach/starbases/requirements"
import { BODIES } from "@/model/starreach/generation/bodies"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"
import type { ArkshipDesignRow, WaystationDesignRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.nomads()
const DEPOSITS = new Map(TABLES.deposits().deposits.map((row) => [row.id, row]))
const MODULES = new Map(TABLE.waystationModules.map((row) => [row.id, row]))
const ARKSHIP_TYPES = new Map<string, ArkshipDesignRow>(TABLE.arkshipDesign.map((row) => [row.id, row]))
const CENTRIFUGE = "waystation-gravitational-centrifuge"
const CENTRIFUGE_CAP = 5
const MACHINE_ARCHETYPES = ["machine", "robot"]

function typeOfArkship({ state, arkship }: DesignArkshipParams): ArkshipDesignRow {
	const first = state.actors.nomads.arkships.find((entry) => entry.empire === arkship.empire)
	return ARKSHIP_TYPES.get(first === arkship ? "capital" : NOMAD_LEVELS.of({ level: arkship.level }).kind)!
}

function matched({ state, arkship, id }: DesignArkshipParams & { id: string }): number {
	const colony = state.colonies.find((entry) => entry.body === arkship.body)
	if (colony === undefined) return 0
	const designation = SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.designation ?? ""
	const item = typeOfArkship({ state, arkship }).items.find((entry) => entry.id === id)!
	let value = item.base
	for (const match of item.matches) if (match.designations.includes(designation) || match.buildings.some((building) => colony.buildings.some((built) => built.id === building))) value += match.add
	return value
}

function arkshipChoices({ state, arkship }: DesignArkshipParams): ArkshipChoice[] {
	const modulesOpen = AI_STARBASE_ROLES.energyAllows({ state, empire: arkship.empire })
	const row = typeOfArkship({ state, arkship })
	const items = row.items
		.filter((item) => item.kind !== "module" || modulesOpen)
		.map((item) => ({ id: item.id, kind: item.kind, priority: matched({ state, arkship, id: item.id }) }))
		.filter((item) => item.priority > 0)
	return AI_STARBASE_ROLES.rank({ state, items }).map((item) => ({ id: item.id, kind: row.items.find((entry) => entry.id === item.id)!.kind }))
}

function depositCounts({ state, system }: DepositCountParams): DepositCounts {
	const counts: DepositCounts = { energy: 0, mining: 0, research: 0 }
	for (const body of BODIES.ofSystem({ state, system })) {
		const rows = (state.worlds.deposits.deposits[body] ?? []).map((id) => DEPOSITS.get(id)).filter((row) => row !== undefined)
		if (rows.some((row) => row.station === "research")) counts.research += 1
		if (rows.some((row) => row.station === "mining" && row.produces.energy !== undefined)) counts.energy += 1
		if (rows.some((row) => row.station === "mining" && row.produces.energy === undefined)) counts.mining += 1
	}
	return counts
}

function typeOfStation({ state, station }: DesignStationParams): WaystationDesignRow {
	const counts = depositCounts({ state, system: station.system })
	const rows = TABLE.waystationDesign
	const weight = (row: WaystationDesignRow) => row.base + (row.id === "generic" ? 0 : row.perDeposit * counts[row.id])
	return rows.reduce((top, row) => (weight(row) > weight(top) ? row : top))
}

function centrifugeAllowed({ state, station, module }: DesignStationParams & { module: string }): boolean {
	const row = MODULES.get(module)!
	if (STARBASE_REQUIREMENTS.station({ state, empire: station.empire, system: station.system, row }) !== null) return false
	const { galaxy } = state
	for (let slot = galaxy.laneAdjOffset[station.system]!; slot < galaxy.laneAdjOffset[station.system + 1]!; slot++) {
		const owner = galaxy.systemOwner[galaxy.laneAdjList[slot]!]!
		if (owner >= 0 && owner !== station.empire) return false // inline_scripts/waystation/ai_design.txt:322-330 no foreign-owned neighbouring system
	}
	return state.actors.nomads.waystations.filter((entry) => entry.empire === station.empire && entry.modules.includes(module)).length < CENTRIFUGE_CAP // :331-342 count >= 5 gives 0
}

function collectable({ state, station, module }: DesignStationParams & { module: string }): boolean {
	if (module === CENTRIFUGE) return centrifugeAllowed({ state, station, module })
	const bodies = BODIES.ofSystem({ state, system: station.system })
	const produced = new Set<string>()
	for (const body of bodies) for (const id of state.worlds.deposits.deposits[body] ?? []) for (const resource of Object.keys(DEPOSITS.get(id)?.produces ?? {})) produced.add(resource)
	const row = MODULES.get(module)!
	if (module === "waystation-trade-module") return produced.has("trade") || state.colonies.some((colony) => colony.system === station.system)
	if (module === "waystation-hydroponics-module") return !MACHINE_ARCHETYPES.includes(state.species[station.empire]!.archetype)
	return row.collects.some((resource) => produced.has(resource))
}

function stationChoices({ state, station }: DesignStationParams): string[] {
	const items = typeOfStation({ state, station }).items
		.filter((item) => !station.modules.includes(item.id) && collectable({ state, station, module: item.id }))
		.map((item) => ({ id: item.id, priority: item.weight * (item.needsFood && MACHINE_ARCHETYPES.includes(state.species[station.empire]!.archetype) ? 0 : 1) }))
		.filter((item) => item.priority > 0)
	return AI_STARBASE_ROLES.rank({ state, items }).map((item) => item.id)
}

export const NOMAD_DESIGN = { arkshipChoices, stationChoices, depositCounts }
