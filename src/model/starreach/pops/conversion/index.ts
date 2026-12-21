import type { Species } from "@/model/starreach/species/types"
import type { AssimilateColonyParams, BatchParams, ColonyRef, DerivedParams, Entry, EligibleParams, EmpireRef, LineageParams, PickParams, SpeciesRef, SweepParams, TargetParams, TransferParams } from "@/model/starreach/pops/conversion/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { POPS } from "@/model/starreach/pops"
import { SPECIES } from "@/model/starreach/species"
import { SPECIES_MODIFICATION } from "@/model/starreach/species/modification"
import { STATE } from "@/model/starreach/state"

const MIN_GROUP = 1e-6
const BATCH_POPS = 100
const ASSIMILATION_POPS = 5
const ASSIMILATION_DICE = 5
const ASSIMILATION_SIDES = 20
const ASSIMILATION_BATCH = 5
const ASSIMILATION = "assimilation"
const FULL = "full"
const CYBORG_SUFFIX = / (Cyborgs|Synths)$/

function eligible({ state, empire, form, colony }: EligibleParams): Entry[] {
	const found: Entry[] = []
	for (const entry of state.colonies) {
		if (entry.empire !== empire || (colony !== undefined && entry.id !== colony.id)) continue
		for (const group of entry.groups) {
			const species = state.species[group.speciesId]!
			if (group.count <= MIN_GROUP || SPECIES.robotic({ species }) || species.form === (form === "cyborg" ? "cyborg" : "synthetic")) continue
			found.push({ colony: entry, group })
		}
	}
	return found
}

function lineage({ state, empire, entry }: LineageParams): boolean {
	return SPECIES.root({ state, species: entry.group.speciesId }) === SPECIES.root({ state, species: empire })
}

function pick({ state, entries }: PickParams): Entry {
	let roll = STATE.rng({ state }).random() * entries.reduce((sum, entry) => sum + entry.group.count, 0)
	for (const entry of entries) {
		roll -= entry.group.count
		if (roll < 0) return entry
	}
	return entries[entries.length - 1]!
}

function derived({ state, species, form }: DerivedParams): Species {
	const parent = state.species[species]!
	const base = parent.name.replace(CYBORG_SUFFIX, "")
	if (form === "cyborg") return { ...parent, name: `${base} Cyborgs`, traits: [...parent.traits], parents: [species], form: "cyborg" }
	const traits = parent.traits.filter((id) => SPECIES.traitById(id)?.archetypes.includes("machine"))
	return { ...parent, name: `${base} Synths`, archetype: "machine", speciesClass: SPECIES.defaultClass({ archetype: "machine" }), traits, parents: [species], form: "synthetic" }
}

function cyborgOf({ state, empire, species }: SpeciesRef): number {
	const found = state.species.findIndex((entry) => entry.form === "cyborg" && entry.parents[0] === species)
	return found >= 0 ? found : SPECIES_MODIFICATION.spawn({ state, empire, parent: species, child: derived({ state, species, form: "cyborg" }) })
}

function synthOf({ state, empire }: EmpireRef): number {
	const found = state.species.findIndex((entry) => entry.form === "synthetic" && entry.parents[0] === empire)
	return found >= 0 ? found : surrogate({ state, empire })
}

function target({ state, empire, form, species }: TargetParams): number {
	return form === "synthetic" ? synthOf({ state, empire }) : cyborgOf({ state, empire, species })
}

function transfer({ state, entry, species, amount }: TransferParams): void {
	const moved = Math.min(amount, entry.group.count)
	entry.group.count -= moved
	POPS.addGroup({ state, colony: entry.colony.id, speciesId: species, ethic: entry.group.ethic, count: moved })
	entry.colony.groups = entry.colony.groups.filter((group) => group.count > MIN_GROUP)
}

function draw({ state, empire, form, within }: SweepParams): number | undefined {
	const entries = eligible({ state, empire, form }).filter(within)
	return entries.length === 0 ? undefined : pick({ state, entries }).group.speciesId
}

function batch({ state, empire, form, count, within }: BatchParams): void {
	for (let done = 0; done < count; done++) {
		const entries = eligible({ state, empire, form }).filter(within)
		if (entries.length === 0) break
		const entry = pick({ state, entries })
		transfer({ state, entry, species: target({ state, empire, form, species: entry.group.speciesId }), amount: BATCH_POPS })
	}
	MODIFIERS.invalidate()
}

function sweep({ state, empire, form, within }: SweepParams): void {
	for (const entry of eligible({ state, empire, form }).filter(within)) transfer({ state, entry, species: target({ state, empire, form, species: entry.group.speciesId }), amount: entry.group.count })
	MODIFIERS.invalidate()
}

function remaining({ state, empire, form, within }: SweepParams): number {
	return eligible({ state, empire, form }).filter(within).length
}

function roll({ state }: Pick<EmpireRef, "state">): number {
	return Math.floor(STATE.rng({ state }).random() * ASSIMILATION_SIDES) + 1
}

function assimilationLoops({ state, colony }: ColonyRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }) as Record<string, number | undefined>
	let counter = (mods["auto-mod-monthly-add"] ?? 0) * (1 + (mods["auto-mod-monthly-mult"] ?? 0))
	for (let die = 0; die < ASSIMILATION_DICE; die++) counter += roll({ state })
	return Math.round(counter / ASSIMILATION_BATCH)
}

function joined({ state, empire, species }: SpeciesRef): number {
	const child = cyborgOf({ state, empire, species })
	const held = state.colonies.some((colony) => colony.empire === empire && colony.groups.some((group) => group.speciesId === child && group.count > MIN_GROUP))
	const rights = POPS.rightsOf({ state, empire, species: child })
	if (!held && rights !== undefined && rights.citizenship === ASSIMILATION) rights.citizenship = FULL
	return child
}

function assimilate({ state, empire, colony }: AssimilateColonyParams): void {
	const loops = assimilationLoops({ state, colony })
	for (let done = 0; done < loops; done++) {
		const entries = eligible({ state, empire, form: "cyborg", colony }).filter((entry) => entry.group.stratum === ASSIMILATION)
		if (entries.length === 0) break
		const entry = entries[Math.floor(STATE.rng({ state }).random() * entries.length)]!
		transfer({ state, entry, species: joined({ state, empire, species: entry.group.speciesId }), amount: ASSIMILATION_POPS })
	}
}

function surrogate({ state, empire }: EmpireRef): number {
	return SPECIES_MODIFICATION.spawn({ state, empire, parent: empire, child: derived({ state, species: empire, form: "synthetic" }) })
}

export const CONVERSION = { eligible, lineage, draw, batch, sweep, remaining, assimilate, surrogate }
