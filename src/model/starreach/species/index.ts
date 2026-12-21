import { CONDITIONS } from "@/model/starreach/conditions"
import { FLAGS } from "@/model/starreach/flags"
import type { EmpireRef } from "@/model/starreach/flags/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet, ModifierSource, Stamped } from "@/model/starreach/modifiers/types"
import type {
	Species,
	SpeciesClassParams,
	SpeciesConformParams,
	SpeciesIdentityParams,
	SpeciesArchetypeParams,
	SpeciesModifiersParams,
	SpeciesNameParams,
	SpeciesRollParams,
	SpeciesAssembledParams,
	SpeciesRootParams,
	LeadingParams,
	SpeciesCompleteParams,
	SpeciesValidateParams,
	SpeciesValidateWithParams,
	SpeciesValidation,
	TraitAssignParams,
	TraitDrawbackParams,
	TraitFillParams,
	TraitFitParams,
	TraitPlaceParams,
	TraitPointsParams,
} from "@/model/starreach/species/types"
import { TABLES } from "@/model/starreach/tables"
import type { SpeciesArchetype, SpeciesClassRow, SpeciesTrait } from "@/model/starreach/tables/types"

const LEADING_SUFFIX = "_leading" // M36 country flags of the leading faction (events/biogenesis_origin_events.txt:1467-1530)
const PSIONIC_TRAITS = ["latent-psionic", "psionic"]
const TRAIT_EFFECTS = new WeakMap<object, Stamped>()
const FOUNDER_EFFECTS = new WeakMap<object, Stamped>()
// Costs of the drawbacks of the 103 randomly rolled biological and lithoid species in the 2201 (all DLC) and 2202 saves, weighted by count.
const DRAWBACKS = [
	{ v: [-2, -1], w: 36 },
	{ v: [-1, -1], w: 36 },
	{ v: [-2], w: 14 },
	{ v: [-2, -2], w: 9 },
	{ v: [-1, -1, -1], w: 3 },
	{ v: [-1], w: 2 },
	{ v: [-3], w: 2 },
	{ v: [-2, -1, -1], w: 1 },
]

function archetypeRule(archetype: SpeciesArchetype) {
	return TABLES.speciesTraits().archetypes.find((rule) => rule.id === archetype)
}

function traitById(id: string): SpeciesTrait | undefined {
	return TABLES.speciesTraits().traits.find((trait) => trait.id === id)
}

const ROBOTIC = new Set(TABLES.speciesTraits().archetypes.filter((rule) => rule.robotic).map((rule) => rule.id))

function robotic({ species }: SpeciesModifiersParams): boolean {
	return ROBOTIC.has(species.archetype)
}

function root({ state, species }: SpeciesRootParams): number {
	let id = species
	for (;;) {
		const entry = state.species[id]
		if (entry === undefined || entry.form === "hybrid" || entry.parents.length === 0) return id
		id = entry.parents[0]!
	}
}

function assembled({ state, empire, species }: SpeciesAssembledParams): boolean {
	const entry = state.species[species]!
	return robotic({ species: entry }) && (entry.form === "synthetic" || root({ state, species }) !== empire)
}

function colonizableClasses(): string[] {
	return TABLES.habitability().preferences.map((preference) => preference.idealClass)
}

function classRow({ speciesClass }: SpeciesClassParams): SpeciesClassRow | undefined {
	return TABLES.speciesTraits().classes.find((row) => row.id === speciesClass)
}

function idealClassesOf({ speciesClass }: SpeciesClassParams): string[] {
	const row = classRow({ speciesClass })
	if (row === undefined) return colonizableClasses()
	return [...colonizableClasses().filter((id) => !row.removedClasses.includes(id)), ...row.addedClasses]
}

function originClass({ species }: SpeciesValidateParams): boolean { // ORIGINS24
	return TABLES.habitability().originPreferences.some((row) => row.idealClass === species.idealClass && row.archetypes.includes(species.archetype))
}

function archetypeWeights(): { v: SpeciesArchetype; w: number }[] {
	const totals = new Map<SpeciesArchetype, number>()
	for (const row of TABLES.speciesTraits().classes) if (row.weight > 0) totals.set(row.archetype, (totals.get(row.archetype) ?? 0) + row.weight)
	return [...totals].map(([v, w]) => ({ v, w }))
}

function defaultClass({ archetype }: SpeciesArchetypeParams): string {
	const row = TABLES.speciesTraits().classes.find((entry) => entry.archetype === archetype && entry.weight > 0) ?? TABLES.speciesTraits().classes.find((entry) => entry.archetype === archetype)
	if (row === undefined) throw new Error(`no species class for ${archetype}`)
	return row.id
}

function placeable({ trait, identity }: TraitPlaceParams): boolean {
	return CONDITIONS.evaluate({ predicate: trait.possible, context: CONDITIONS.empire({ archetype: identity.archetype, speciesClass: identity.speciesClass, idealClass: identity.idealClass }) })
}

function validateWith({ species, extraPoints, extraPicks }: SpeciesValidateWithParams): SpeciesValidation {
	const reasons: string[] = []
	const rule = archetypeRule(species.archetype)
	if (!rule) return { valid: false, reasons: [`unknown archetype ${species.archetype}`] }
	const classRowFound = classRow({ speciesClass: species.speciesClass })
	if (classRowFound === undefined || classRowFound.archetype !== species.archetype) reasons.push(`species class ${species.speciesClass} does not fit ${species.archetype}`)
	if (!idealClassesOf({ speciesClass: species.speciesClass }).includes(species.idealClass) && !originClass({ species })) { // ORIGINS24
		reasons.push(`ideal class ${species.idealClass} is not colonizable`)
	}
	const traits: SpeciesTrait[] = []
	for (const id of species.traits) {
		const trait = traitById(id)
		if (!trait) reasons.push(`unknown trait ${id}`)
		else if (traits.includes(trait)) reasons.push(`duplicate trait ${id}`)
		else if (!trait.archetypes.includes(species.archetype)) {
			reasons.push(`trait ${id} is not allowed for ${species.archetype}`)
		} else if (!placeable({ trait, identity: species })) {
			reasons.push(`trait ${id} is not allowed for ${species.speciesClass} or ${species.idealClass}`)
		} else if (trait.category === "cyborg" && species.form !== "cyborg") reasons.push(`trait ${id} needs a cyborg species`)
		if (trait) traits.push(trait)
	}
	const points = traits.reduce((sum, trait) => sum + trait.cost, 0)
	const allowance = rule.traitPoints + extraPoints
	if (points > allowance) reasons.push(`trait cost ${points} exceeds ${allowance}`)
	const counted = traits.filter((trait) => trait.cost !== 0).length
	if (counted > rule.maxTraits + extraPicks) reasons.push(`${counted} traits exceed ${rule.maxTraits + extraPicks}`)
	for (const trait of traits) {
		const clash = trait.opposites.find((opposite) => species.traits.includes(opposite))
		if (clash) reasons.push(`trait ${trait.id} opposes ${clash}`)
	}
	return { valid: reasons.length === 0, reasons }
}

function validate({ species }: SpeciesValidateParams): SpeciesValidation {
	return validateWith({ species, extraPoints: 0, extraPicks: 0 })
}

function traitPoints({ traits }: TraitPointsParams): number {
	return traits.reduce((sum, id) => sum + (traitById(id)?.cost ?? 0), 0)
}

function fits({ species, candidate, extraPoints, extraPicks }: TraitFitParams): boolean {
	return validateWith({ species: { ...species, traits: [...species.traits, candidate] }, extraPoints, extraPicks }).valid
}

function rollableTraits(identity: SpeciesIdentityParams): SpeciesTrait[] {
	return TABLES.speciesTraits().traits.filter(
		(trait) =>
			trait.initial &&
			trait.randomized &&
			trait.origins.length === 0 &&
			trait.civics.length === 0 &&
			trait.category !== "cyborg" &&
			trait.archetypes.includes(identity.archetype) &&
			placeable({ trait, identity }),
	)
}

function fillPoints({ rng, species, pool, extraPoints, extraPicks }: TraitFillParams): string[] | undefined {
	const rule = archetypeRule(species.archetype)!
	const left = rule.traitPoints + extraPoints - traitPoints(species)
	if (left === 0) return species.traits
	const picks = rule.maxTraits + extraPicks - species.traits.filter((id) => traitById(id)!.cost !== 0).length
	const candidates = pool.filter((trait) => trait.cost > 0 && (picks > 1 || trait.cost === left) && fits({ species, candidate: trait.id, extraPoints, extraPicks }))
	while (candidates.length > 0) {
		const trait = rng.choice(candidates)
		const filled = fillPoints({ rng, species: { ...species, traits: [...species.traits, trait.id] }, pool, extraPoints, extraPicks })
		if (filled !== undefined) return filled
		candidates.splice(candidates.indexOf(trait), 1)
	}
	return undefined
}

function addDrawbacks({ rng, species, pool, costs, extraPicks }: TraitDrawbackParams): string[] | undefined {
	const traits = [...species.traits]
	for (const cost of costs) {
		const fitting = pool.filter((trait) => trait.cost === cost && fits({ species: { ...species, traits }, candidate: trait.id, extraPoints: Number.POSITIVE_INFINITY, extraPicks }))
		if (fitting.length === 0) return undefined
		traits.push(rng.choice(fitting).id)
	}
	return traits
}

function assignTraits({ rng, species, granted, barred, extraPoints, extraPicks, drawbacks }: TraitAssignParams): string[] | undefined {
	const pool = rollableTraits(species).filter((trait) => !barred.includes(trait.id) && !granted.includes(trait.id))
	const base = { ...species, traits: [...granted] }
	const untried = drawbacks ? [...DRAWBACKS] : []
	while (untried.length > 0) {
		const costs = rng.weightedChoice(untried)!
		untried.splice(untried.findIndex((entry) => entry.v === costs), 1)
		const traits = addDrawbacks({ rng, species: base, pool, costs, extraPicks })
		const filled = traits && fillPoints({ rng, species: { ...base, traits }, pool, extraPoints, extraPicks })
		if (filled !== undefined) return filled
	}
	return fillPoints({ rng, species: base, pool, extraPoints, extraPicks })
}

function complete({ species, extraPicks }: SpeciesCompleteParams): boolean {
	return validateWith({ species, extraPoints: 0, extraPicks }).valid && traitPoints(species) === archetypeRule(species.archetype)!.traitPoints
}

function barredTraits({ species, context }: SpeciesConformParams): string[] {
	return rollableTraits(species).filter((trait) => CONDITIONS.evaluate({ predicate: trait.forbidden, context })).map((trait) => trait.id)
}

function rollName({ rng, taken }: SpeciesNameParams): string {
	const text = TABLES.speciesText()
	let name = rng.choice(text.prefixes) + rng.choice(text.suffixes)
	while (taken.has(name)) name = rng.choice(text.prefixes) + rng.choice(text.suffixes)
	return name
}

function roll({ rng, archetype, extraPoints, drawbacks }: SpeciesRollParams): Species {
	const classes = TABLES.speciesTraits().classes.filter((row) => row.archetype === archetype && row.weight > 0).map((row) => ({ v: row.id, w: row.weight }))
	const speciesClass = classes.length > 0 ? rng.weightedChoice(classes)! : defaultClass({ archetype })
	const idealClass = rng.choice(idealClassesOf({ speciesClass }))
	const text = TABLES.speciesText()
	const species: Species = {
		name: rollName({ rng, taken: new Set() }),
		appearance: rng.choice(text.appearances),
		archetype,
		speciesClass,
		idealClass,
		traits: [],
		parents: [],
		form: "natural",
	}
	const traits = assignTraits({ rng, species, granted: [], barred: [], extraPoints, extraPicks: 0, drawbacks })
	if (traits === undefined) throw new Error(`no trait set spends the points of ${speciesClass}`)
	return { ...species, traits }
}

function conform({ species, context }: SpeciesConformParams): Species {
	return { ...species, traits: species.traits.filter((id) => !CONDITIONS.evaluate({ predicate: traitById(id)?.forbidden ?? { op: "const", value: false }, context })) }
}

function psionic({ species }: SpeciesModifiersParams): boolean {
	return species.traits.some((id) => PSIONIC_TRAITS.includes(id))
}

const upkeep = Map.groupBy(TABLES.economy().constants[0].popUpkeep, (row) => row.archetype)
// 16_infernals_traits.txt, trait_infernal and @living_standard_alloys_normal.
const thermalUpkeep = [{ resource: "alloys", amount: 0.25 }]
const thermal = { "leader-lifespan": 10 }
const lithoid = TABLES.sumModifiers(traitById("lithoid")!.modifiers)

function primary(species: Pick<Species, "speciesClass" | "archetype">) {
	if (species.speciesClass === "infernal") return { name: "Thermophile", upkeep: thermalUpkeep, effects: thermal }
	const rock = species.archetype === "lithoid"
	const name = rock ? "Lithoid" : species.archetype === "machine" ? "Machine" : species.archetype === "robot" ? "Mechanical" : "Organic"
	return { name, upkeep: upkeep.get(species.archetype) ?? [], effects: rock ? lithoid : {} }
}

function modifiers({ species }: SpeciesModifiersParams): ModifierSet {
	const entries = species.traits.filter((id) => id !== "lithoid" || species.archetype !== "lithoid").flatMap((id) => traitById(id)?.modifiers ?? [])
	return MODIFIERS.merge({ sets: [primary(species).effects, TABLES.sumModifiers(entries)] })
}

function leadingFaction({ state, empire }: EmpireRef): string {
	return MODIFIERS.memo({ key: `leading-faction:${empire}`, compute: () => findLeading({ state, empire }) })
}

function findLeading({ state, empire }: EmpireRef): string {
	const flags = FLAGS.of({ state, empire })
	for (const name in flags) if (flags[name]! > 0 && name.endsWith(LEADING_SUFFIX)) return name.slice(0, -LEADING_SUFFIX.length)
	return ""
}

function withLeading({ species, faction }: LeadingParams): ModifierSet {
	const entries = species.traits.flatMap((id) => traitById(id)?.leading.find((row) => row.faction === faction)?.modifiers ?? [])
	return entries.length === 0 ? modifiers({ species }) : MODIFIERS.merge({ sets: [modifiers({ species }), TABLES.sumModifiers(entries)] })
}

function founderMods({ species, faction }: LeadingParams): ModifierSet {
	const founder: Record<string, number> = { ...withLeading({ species, faction }) }
	for (const key of Object.keys(founder)) {
		if (MODIFIERS.isGroupKey(key)) delete founder[key]
	}
	return founder
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind === "group") {
		const species = state.species[scope.species]
		if (!species) return {}
		const faction = leadingFaction({ state, empire: scope.empire })
		return MODIFIERS.stamped({ cache: TRAIT_EFFECTS, owner: species, stamp: [species.speciesClass, species.archetype, species.traits, species.traits.length, faction], compute: () => withLeading({ species, faction }) })
	}
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const species = state.species[scope.empire]
	if (!species) return {}
	const faction = leadingFaction({ state, empire: scope.empire })
	return MODIFIERS.stamped({ cache: FOUNDER_EFFECTS, owner: species, stamp: [species.speciesClass, species.archetype, species.traits, species.traits.length, faction], compute: () => founderMods({ species, faction }) })
}

export const SPECIES = {
	placeable,
	primary,
	archetypeWeights,
	defaultClass,
	idealClassesOf,
	conform,
	validate,
	validateWith,
	assignTraits,
	complete,
	barredTraits,
	traitById,
	assembled,
	robotic,
	root,
	roll,
	rollName,
	modifiers,
	psionic,
	modifierSource: modifierSource satisfies ModifierSource,
}
