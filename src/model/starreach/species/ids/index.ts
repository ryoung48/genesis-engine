import type { ShiftParams } from "@/model/starreach/species/ids/types"

function shifted(id: number, at: number): number {
	return id >= at ? id + 1 : id
}

function shift({ state, at }: ShiftParams): void {
	for (const species of state.species) species.parents = species.parents.map((id) => shifted(id, at))
	for (const colony of state.colonies) for (const group of colony.groups) group.speciesId = shifted(group.speciesId, at)
	for (const rights of state.rights) rights.species = shifted(rights.species, at)
	for (const project of state.modification.projects) project.species = shifted(project.species, at)
	for (const hybrid of state.modification.hybrids) {
		hybrid.a = shifted(hybrid.a, at)
		hybrid.b = shifted(hybrid.b, at)
		hybrid.child = shifted(hybrid.child, at)
	}
	for (const refugees of state.refugees.pending) refugees.species = shifted(refugees.species, at)
	for (const flow of state.refugees.flows) flow.species = shifted(flow.species, at)
}

export const SPECIES_IDS = { shift }
