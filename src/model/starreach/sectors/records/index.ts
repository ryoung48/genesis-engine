import type {
	ColonyRef,
	EmptyParams,
	EmpireRef,
	SectorRef,
	SystemRef,
} from "@/model/starreach/sectors/records/types"
import type { ColonyRecord, Sector, SectorsState } from "@/model/starreach/sectors/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function empty({ systemCount }: EmptyParams): SectorsState {
	return { nextId: 0, list: [], systemSector: new Int32Array(systemCount).fill(-1), colonies: [] }
}

function coreOf({ state, empire }: EmpireRef): Sector | undefined {
	return state.sectors.list.find((sector) => sector.core && sector.empire === empire)
}

function byId({ state, id }: SectorRef): Sector | undefined {
	return state.sectors.list.find((sector) => sector.id === id)
}

function ofSystem({ state, system }: SystemRef): Sector | undefined {
	const id = state.sectors.systemSector[system]
	return id === undefined || id < 0 ? undefined : byId({ state, id })
}

function ofColony({ state, colony }: ColonyRef): ColonyRecord | undefined {
	return state.sectors.colonies[colony]
}

function sync({ state }: StepParams): void {
	const { colonies } = state.sectors
	while (colonies.length < state.colonies.length) colonies.push({ designation: "", chosen: "", modifiers: [], conversions: [] })
}

export const SECTOR_RECORDS = { empty, coreOf, byId, ofSystem, ofColony, sync }
