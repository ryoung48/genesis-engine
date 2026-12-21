import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireParams, PlanParams, SpeciesParams, StepTraitsParams, TraitPlan } from "@/model/starreach/ai/species/types"
import { COMMANDS } from "@/model/starreach/commands"
import { GOVERNMENT } from "@/model/starreach/government"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { POLICIES } from "@/model/starreach/politics/policies"
import { SPECIES } from "@/model/starreach/species"
import { SPECIES_MODIFICATION } from "@/model/starreach/species/modification"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const EXT = TABLES.speciesExt()
const C = EXT.constants[0]
const TRAITS = TABLES.speciesTraits().traits
const REFUGEE_GROUP = "refugees"
const ALLOWED = "refugees-allowed"
const CITIZENS = "refugees-only-citizens"
const XENOPHILE = "open"
const MAX_STEPS = 3
const MIN_GAIN = 1e-4
const DAYS_PER_YEAR = 360

function refugeePick({ state, empire }: EmpireParams): string {
	const points = GOVERNMENT.ethicPoints({ government: state.governments[empire]! })
	return points[XENOPHILE] !== undefined || PERSONALITY.has({ state, empire, behaviour: "multispecies" }) ? ALLOWED : CITIZENS
}

function reviseRefugees({ state, empire }: EmpireParams): void {
	const group = POLICIES.groups({ state, empire }).find((entry) => entry.id === REFUGEE_GROUP)
	if (group === undefined || !POLICIES.changeable({ state, empire, group })) return
	const options = POLICIES.selectable({ state, empire, group }).map((option) => option.id)
	const wanted = refugeePick({ state, empire })
	const pick = options.includes(wanted) ? wanted : options.includes(CITIZENS) ? CITIZENS : undefined
	if (pick !== undefined && pick !== POLICIES.held({ state, empire, group })?.id) COMMANDS.apply({ state, command: { kind: "set-policy", empire, group: group.id, option: pick } })
}

function worse({ state, empire, species }: SpeciesParams): boolean {
	const entry = state.species[species]!
	const parent = state.species[entry.parents[0]!]!
	return SPECIES_MODIFICATION.jobValue({ state, empire, species: entry }) < SPECIES_MODIFICATION.jobValue({ state, empire, species: parent })
}

function reviseIntegration({ state, empire }: EmpireParams): void {
	for (const rights of state.rights.filter((row) => row.empire === empire)) {
		const species = state.species[rights.species]!
		if (species.parents.length === 0 || (species.form !== "modified" && species.form !== "cyborg")) continue
		const wanted = worse({ state, empire: rights.empire, species: rights.species }) ? "integrate-into-default" : "no-integration"
		if (wanted !== rights.integration) COMMANDS.apply({ state, command: { kind: "set-integration", empire: rights.empire, species: rights.species, integration: wanted } })
	}
}

function value({ state, empire, species, traits }: StepTraitsParams): number {
	return SPECIES_MODIFICATION.jobValue({ state, empire, species: { ...state.species[species]!, traits } })
}

function bestStep({ state, empire, species, traits }: StepTraitsParams): string[] | undefined {
	const entry = state.species[species]!
	const base = value({ state, empire, species, traits })
	let best: string[] | undefined
	let top = MIN_GAIN
	const options = [
		...TRAITS.filter(
			(trait) =>
				trait.archetypes.includes(entry.archetype) &&
				(trait.category !== "cyborg" || entry.form === "cyborg") &&
				!traits.includes(trait.id) &&
				SPECIES_MODIFICATION.traitWeight({ state, empire, species: entry, traits, trait: trait.id }) > 0,
		).map((trait) => [...traits, trait.id]),
		...traits.filter((id) => (SPECIES.traitById(id)?.cost ?? 0) < 0).map((id) => traits.filter((other) => other !== id)),
	]
	for (const next of options) {
		if (!SPECIES_MODIFICATION.traitsValid({ state, empire, species: entry, traits: next })) continue
		const addTraits = next.filter((id) => !traits.includes(id))
		const removeTraits = traits.filter((id) => !next.includes(id))
		if (!SPECIES_MODIFICATION.traitsUnlocked({ state, empire, species, addTraits, removeTraits })) continue
		const gain = value({ state, empire, species, traits: next }) - base
		if (gain > top) {
			top = gain
			best = next
		}
	}
	return best
}

function plan({ state, empire, species }: SpeciesParams): TraitPlan | undefined {
	const original = state.species[species]!.traits
	let traits = original
	for (let step = 0; step < MAX_STEPS; step++) {
		const next = bestStep({ state, empire, species, traits })
		if (next === undefined) break
		traits = next
	}
	if (traits === original) return undefined
	return { traits, addTraits: traits.filter((id) => !original.includes(id)), removeTraits: original.filter((id) => !traits.includes(id)) }
}

function due({ state, empire }: EmpireParams): boolean {
	const last = state.modification.history.filter((entry) => entry.empire === empire).reduce((day, entry) => Math.max(day, entry.day), -Infinity)
	const projects = state.modification.projects.some((project) => project.empire === empire)
	return !projects && state.day - last >= C.aiModifyYears * DAYS_PER_YEAR
}

function modifiable({ state, empire }: EmpireParams): number[] {
	return state.rights
		.filter((row) => row.empire === empire && (SPECIES.root({ state, species: row.species }) === empire || state.species[row.species]!.archetype === "robot") && SPECIES_MODIFICATION.allowed({ state, empire, species: row.species }) && SPECIES_MODIFICATION.popsOf({ state, empire, species: row.species }) > 0)
		.map((row) => row.species)
		.sort((a, b) => SPECIES_MODIFICATION.popsOf({ state, empire, species: b }) - SPECIES_MODIFICATION.popsOf({ state, empire, species: a }) || a - b)
}

function submit({ state, empire, species, plan: change }: PlanParams): boolean {
	const income = state.stockpiles[empire]!.net[SPECIES_MODIFICATION.areaOf({ state, species })]
	const cost = SPECIES_MODIFICATION.cost({ state, empire, species, addTraits: change.addTraits, removeTraits: change.removeTraits })
	if (cost > C.aiModifyMaxMonths * Math.max(0, income)) return false
	return COMMANDS.apply({ state, command: { kind: "modify-species", empire, species, addTraits: change.addTraits, removeTraits: change.removeTraits } }).accepted
}

function modify({ state, empire }: EmpireParams): void {
	if (!due({ state, empire })) return
	for (const species of modifiable({ state, empire })) {
		const change = plan({ state, empire, species })
		if (change !== undefined && submit({ state, empire, species, plan: change })) return
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.policies.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		reviseRefugees({ state, empire })
		reviseIntegration({ state, empire })
		modify({ state, empire })
	}
}

export const AI_SPECIES = { step }
