import type { EmpireRef, IdRef, SpecimenRef, StateRef } from "@/model/starreach/archive/holdings/types"
import type { HeldSpecimen } from "@/model/starreach/archive/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { SpecimenRow } from "@/model/starreach/tables/types"

const ROWS = new Map(TABLES.archive().specimens.map((row) => [row.id, row]))

function row({ id }: IdRef): SpecimenRow | undefined {
	return ROWS.get(id)
}

function owned({ state }: StateRef): Set<string> {
	return new Set(state.archive.empires.flatMap((entry) => entry.held.map((held) => held.specimen)))
}

function held({ state, empire }: EmpireRef): HeldSpecimen[] {
	return state.archive.empires[empire]?.held ?? []
}

function give({ state, empire, specimen }: SpecimenRef): boolean {
	const entry = state.archive.empires[empire]
	if (entry === undefined || !ROWS.has(specimen) || owned({ state }).has(specimen)) return false
	entry.held.push({ specimen, day: state.day, exhibited: false, storedUntil: 0 })
	state.archive.stats.found += 1
	MODIFIERS.invalidate()
	return true
}

export const ARCHIVE_HOLDINGS = { row, owned, held, give }
