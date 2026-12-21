import { COLONY } from "@/model/starreach/colonies"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { CONDITIONS } from "@/model/starreach/conditions"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { POPS } from "@/model/starreach/pops"
import { OFFERS } from "@/model/starreach/research/offers"
import { SPECIES } from "@/model/starreach/species"
import type { ResearchArea } from "@/model/starreach/modifiers/types"
import type {
	AreaParams,
	ColonyRef,
	ColonySpeciesPops,
	CrossbreedColonyParams,
	EmpireRef,
	FinishParams,
	ModifyParams,
	ModifyResult,
	PairRef,
	ShiftGroupsParams,
	SpawnParams,
	SpeciesRef,
	TraitSetParams,
	TraitsRef,
	TraitWeightParams,
	ValueParams,
} from "@/model/starreach/species/modification/types"
import type { Species } from "@/model/starreach/species/types"
import { TABLES } from "@/model/starreach/tables"
import type { ModdingRule } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const EXT = TABLES.speciesExt()
const C = EXT.constants[0]
const GROWTH_RATE = TABLES.economy().constants[0].growthRate
const CROSSBREED_PERK = "xeno-compatibility"
const MIN_GROUP = 1e-6
const TRAIT_COSTS = new Map(TABLES.speciesTraits().traits.map((trait) => [trait.id, trait.cost]))
const TRAIT_ROWS = new Map(TABLES.speciesTraits().traits.map((trait) => [trait.id, trait]))
const JOB_ROWS = TABLES.economy().jobs

function empireColonies({ state, empire }: EmpireRef) {
	return state.colonies.filter((colony) => colony.empire === empire)
}

function popsOf({ state, empire, species }: SpeciesRef): number {
	let total = 0
	for (const colony of empireColonies({ state, empire })) for (const group of colony.groups) if (group.speciesId === species) total += group.count
	return total
}

function ruleOf(species: Species): ModdingRule | undefined {
	return EXT.moddingRules.find((rule) => rule.archetypes.includes(species.archetype))
}

function allowed({ state, empire, species }: SpeciesRef): boolean {
	const rule = ruleOf(state.species[species]!)
	return rule !== undefined && PREREQUISITES.met({ state, empire, techs: rule.prerequisites })
}

function extraPoints({ state, empire, species }: TraitSetParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const key = species.archetype === "robot" ? "trait-points:robot" : species.archetype === "machine" ? "trait-points:machine" : "trait-points"
	return (mods[key] ?? 0) + (species.form === "cyborg" ? C.cyborgTraitPoints : 0)
}

function extraPicks({ state, empire, species }: TraitSetParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const key = species.archetype === "robot" ? "trait-picks:robot" : species.archetype === "machine" ? "trait-picks:machine" : "trait-picks"
	return mods[key] ?? 0
}

function traitsValid({ state, empire, species, traits }: TraitSetParams): boolean {
	const candidate = { ...species, traits }
	const params = { state, empire, species: candidate, traits }
	return SPECIES.validateWith({ species: candidate, extraPoints: extraPoints(params), extraPicks: extraPicks(params) }).valid
}

function traitsUnlocked({ state, empire, species, addTraits, removeTraits }: TraitsRef): boolean {
	const context = OFFERS.context({ state, empire })
	const held = state.species[species]!.traits
	const added = addTraits.filter((id) => !held.includes(id)).every((id) => CONDITIONS.evaluate({ predicate: TRAIT_ROWS.get(id)!.add, context }))
	return added && removeTraits.filter((id) => held.includes(id)).every((id) => CONDITIONS.evaluate({ predicate: TRAIT_ROWS.get(id)!.remove, context }))
}

function traitWeight({ state, empire, species, traits, trait }: TraitWeightParams): number {
	const context = { ...OFFERS.context({ state, empire }), archetype: species.archetype, speciesClass: species.speciesClass, idealClass: species.idealClass, traits }
	return CONDITIONS.weight({ weight: TRAIT_ROWS.get(trait)!.weight, context })
}

function resulting({ state, species, addTraits, removeTraits }: TraitsRef): string[] {
	return [...state.species[species]!.traits.filter((id) => !removeTraits.includes(id)), ...addTraits.filter((id) => !state.species[species]!.traits.includes(id))]
}

function changedCost({ state, species, addTraits, removeTraits }: TraitsRef): number {
	const held = state.species[species]!.traits
	let total = 0
	for (const id of addTraits) if (!held.includes(id)) total += Math.abs(TRAIT_COSTS.get(id) ?? 0)
	for (const id of removeTraits) if (held.includes(id)) total += Math.abs(TRAIT_COSTS.get(id) ?? 0)
	return total
}

function areaOf({ state, species }: AreaParams): ResearchArea {
	const { archetype } = state.species[species]!
	return archetype === "robot" || archetype === "machine" ? "engineering" : "society"
}

function cost({ state, empire, species, addTraits, removeTraits }: TraitsRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const row = areaOf({ state, species }) === "engineering" ? C.modifyRobotCost : C.modifySpeciesCost
	const perPop = row.perPoint * changedCost({ state, empire, species, addTraits, removeTraits }) + row.perPop
	return (row.base + perPop * popsOf({ state, empire, species })) * Math.max(0, 1 + (mods["modify-species-cost"] ?? 0))
}

function validate({ state, command }: ModifyParams): ModifyResult {
	const { empire, species, addTraits, removeTraits } = command
	if (POPS.rightsOf({ state, empire, species }) === undefined) return { accepted: false, reason: "unknown-species" }
	if (!allowed({ state, empire, species })) return { accepted: false, reason: "not-allowed" }
	if ([...addTraits, ...removeTraits].some((id) => !TRAIT_COSTS.has(id))) return { accepted: false, reason: "unknown-trait" }
	const held = state.species[species]!.traits
	if (addTraits.every((id) => held.includes(id)) && removeTraits.every((id) => !held.includes(id))) return { accepted: false, reason: "no-change" }
	if (!traitsUnlocked({ state, empire, species, addTraits, removeTraits })) return { accepted: false, reason: "trait-locked" }
	if (!traitsValid({ state, empire, species: state.species[species]!, traits: resulting({ state, empire, species, addTraits, removeTraits }) })) return { accepted: false, reason: "invalid-traits" }
	if (state.modification.projects.some((project) => project.empire === empire && project.species === species)) return { accepted: false, reason: "already-modifying" }
	if (state.research[empire]!.areas[areaOf({ state, species })].progress < 0) return { accepted: false, reason: "research-debt" }
	return { accepted: true }
}

function apply({ state, command }: ModifyParams): void {
	const { empire, species, addTraits, removeTraits } = command
	state.research[empire]!.areas[areaOf({ state, species })].progress -= cost({ state, empire, species, addTraits, removeTraits })
	state.modification.projects.push({ empire, species, addTraits: [...addTraits], removeTraits: [...removeTraits], start: state.day })
}

function generation({ state, species }: SpeciesRef): number {
	let depth = 1
	for (let id = species; state.species[id]!.parents.length > 0 && state.species[id]!.form !== "hybrid"; id = state.species[id]!.parents[0]!) depth += 1
	return depth
}

function spawn({ state, empire, parent, child }: SpawnParams): number {
	state.species.push(child)
	const id = state.species.length - 1
	const from = POPS.ensureRights({ state, empire, species: parent })
	const rights = POPS.ensureRights({ state, empire, species: id })
	rights.citizenship = from.citizenship
	rights.livingStandard = from.livingStandard
	rights.purge = from.purge
	return id
}

function shiftGroups({ state, empire, from, to, share }: ShiftGroupsParams): void {
	for (const colony of empireColonies({ state, empire })) {
		for (const group of [...colony.groups]) {
			if (group.speciesId !== from) continue
			const moved = group.count * share
			group.count -= moved
			POPS.addGroup({ state, colony: colony.id, speciesId: to, ethic: group.ethic, count: moved })
		}
		colony.groups = colony.groups.filter((group) => group.count > MIN_GROUP)
	}
}

function finish({ state, project }: FinishParams): void {
	const { empire, species } = project
	const parent = state.species[species]!
	const base = parent.name.replace(/ Mk\d+$/, "")
	const child: Species = {
		...parent,
		name: `${base} Mk${generation({ state, empire, species }) + 1}`,
		traits: resulting({ state, empire, species, addTraits: project.addTraits, removeTraits: project.removeTraits }),
		parents: [species],
		form: parent.form === "natural" ? "modified" : parent.form,
	}
	const id = spawn({ state, empire, parent: species, child })
	shiftGroups({ state, empire, from: species, to: id, share: C.modifySpeciesShare })
	state.modification.history.push({ empire, day: state.day })
}

function complete({ state }: StepParams): void {
	const due = state.modification.projects.filter((project) => state.research[project.empire]!.areas[areaOf({ state, species: project.species })].progress >= 0)
	if (due.length === 0) return
	state.modification.projects = state.modification.projects.filter((project) => !due.includes(project))
	for (const project of due) finish({ state, project })
	MODIFIERS.invalidate()
}

function colonySpecies({ state, colony }: ColonyRef): ColonySpeciesPops[] {
	const totals = new Map<number, number>()
	for (const group of state.colonies[colony]!.groups) totals.set(group.speciesId, (totals.get(group.speciesId) ?? 0) + group.count)
	return [...totals].map(([species, count]) => ({ species, count })).sort((x, y) => y.count - x.count || x.species - y.species)
}

function hybridOf({ state, empire, a, b }: PairRef): number | undefined {
	return state.modification.hybrids.find((hybrid) => hybrid.empire === empire && ((hybrid.a === a && hybrid.b === b) || (hybrid.a === b && hybrid.b === a)))?.child
}

function blend({ state, empire, a, b }: PairRef): Species {
	const first = state.species[a]!
	const second = state.species[b]!
	const union = [...new Set([...first.traits, ...second.traits])].sort((x, y) => (TRAIT_COSTS.get(y) ?? 0) - (TRAIT_COSTS.get(x) ?? 0) || x.localeCompare(y))
	const draft: Species = { name: `${first.name}-${second.name}`, appearance: first.appearance, archetype: first.archetype, speciesClass: first.speciesClass, idealClass: first.idealClass, traits: [], parents: [a, b], form: "hybrid" }
	for (const id of union) if (traitsValid({ state, empire, species: draft, traits: [...draft.traits, id] })) draft.traits.push(id)
	return draft
}

function hybridSpecies({ state, empire, a, b }: PairRef): number {
	const existing = hybridOf({ state, empire, a, b })
	if (existing !== undefined) return existing
	const id = spawn({ state, empire, parent: a, child: blend({ state, empire, a, b }) })
	state.modification.hybrids.push({ empire, a, b, child: id })
	return id
}

function crossbreedColony({ state, empire, colony }: CrossbreedColonyParams): void {
	const eligible = colonySpecies({ state, colony }).filter((entry) => state.species[entry.species]!.archetype === "biological" && state.species[entry.species]!.form !== "hybrid" && entry.count >= C.crossbreedMinPops)
	if (eligible.length < 2) return
	const [first, second] = eligible as [ColonySpeciesPops, ColonySpeciesPops]
	const entry = state.colonies[colony]!
	const free = COLONY.housing({ state, colony }) - COLONY.totalPops({ groups: entry.groups })
	const amount = Math.min(C.crossbreedRate * GROWTH_RATE * (first.count + second.count), free)
	if (amount <= 0) return
	const child = hybridSpecies({ state, empire, a: first.species, b: second.species })
	const ethic = entry.groups.find((group) => group.speciesId === first.species)!.ethic
	POPS.addGroup({ state, colony, speciesId: child, ethic, count: amount })
}

function crossbreed({ state }: StepParams): void {
	for (const colony of state.colonies) {
		if (state.traditions[colony.empire]?.perks.includes(CROSSBREED_PERK)) crossbreedColony({ state, empire: colony.empire, colony: colony.id })
	}
}

function integrate({ state }: StepParams): void {
	for (const rights of [...state.rights]) {
		const species = state.species[rights.species]!
		if (rights.integration !== "integrate-into-default" || species.parents.length === 0) continue
		const share = C.subspeciesIntegrationBase / C.integrationDivisor
		for (const colony of empireColonies({ state, empire: rights.empire })) {
			for (const group of [...colony.groups]) {
				if (group.speciesId !== rights.species) continue
				const moved = group.count * share
				group.count -= moved
				POPS.addGroup({ state, colony: colony.id, speciesId: species.parents[0]!, ethic: group.ethic, count: moved })
			}
		}
	}
}

function month(params: StepParams): void {
	complete(params)
	crossbreed(params)
	integrate(params)
}

function jobValue({ state, empire, species }: ValueParams): number {
	const mods = SPECIES.modifiers({ species }) as Record<string, number | undefined>
	const mix = new Map<string, number>()
	let total = 0
	for (const colony of empireColonies({ state, empire })) {
		for (const row of JOB_ROWS) {
			const filled = colony.report.filled[row.id as keyof typeof colony.report.filled] ?? 0
			mix.set(row.id, (mix.get(row.id) ?? 0) + filled)
			total += filled
		}
	}
	if (total <= 0) return 0
	let value = 0
	for (const row of JOB_ROWS) {
		const share = (mix.get(row.id) ?? 0) / total
		value += share * ((mods["job-output:all"] ?? 0) + (mods[`job-output:${row.id}`] ?? 0) + (row.category === "ruler" ? 0 : (mods[`job-output:${row.category}`] ?? 0)))
	}
	return value
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const SPECIES_MODIFICATION = {
	registration,
	validate,
	apply,
	month,
	cost,
	areaOf,
	allowed,
	traitsValid,
	traitsUnlocked,
	traitWeight,
	resulting,
	jobValue,
	popsOf,
	generation,
	spawn,
	shiftGroups,
}
