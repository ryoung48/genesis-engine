import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import type { ApplyParams, Candidates, EmpireParams, LeviathanParams, PoolParams, TagOfParams, Tagging } from "@/model/starreach/evolutionary-predators/choices/types"
import type { TraitPickParams } from "@/model/starreach/evolutionary-predators/types"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SPECIES } from "@/model/starreach/species"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.evopred().constants[0]
const SUFFIX = "_evopred"
const LEVIATHAN = "leviathan_evo_pred"
const RANDOM = "random"
const UNNATURAL = "unnatural-selection"
const BASE_TAGS = ["organic", "positive"]
const BARRED_TAGS = ["special", "cybernetic", "presapient", "drawbacks"]
const UNBUILT_OPTIONS = ["plasmic_evopred"]
const GENERAL_TAGS = ["pop_growth", "pop_output", "leader", "habitability", "upkeep"]
const STAGE_THREE = "mutation-stage-3-swap"
const RESEQUENCING = "genetics-resequencing"
const LEVIATHAN_TRAITS = [
	{ dna: "dragon", trait: "drake-scaled" },
	{ dna: "voidspawn", trait: "voidling" },
	{ dna: "tiyanki", trait: "tiyanki" },
]

function marks({ state, empire }: EmpireParams): string[] {
	return state.traditions[empire]?.marks ?? []
}

function tagOf({ option }: TagOfParams): Tagging | undefined {
	const key = option.endsWith(SUFFIX) ? option.slice(0, -SUFFIX.length) : option
	if (GENERAL_TAGS.includes(key)) return { tags: [key, ...BASE_TAGS], species: false }
	if (TABLES.evopred().speciesTypes.includes(key)) return { tags: [key, ...BASE_TAGS], species: true }
	return undefined
}

function advanced({ state, empire }: EmpireParams): boolean {
	return TABLES.evopred().advancedTraditions.some((id) => marks({ state, empire }).includes(id))
}

function pool({ state, empire, tags, species, advanced: allowed }: PoolParams): Candidates {
	const held = state.species[empire]!
	const gestalt = EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! })
	const barred = species ? BARRED_TAGS : [...BARRED_TAGS, "species"]
	return TABLES.speciesTraits().traits.filter(
		(trait) =>
			tags.every((needed) => trait.tags.includes(needed)) &&
			!barred.some((blocked) => trait.tags.includes(blocked)) &&
			!trait.tags.includes("leviathan") &&
			(allowed || !trait.tags.includes("genetic_ascension")) &&
			(!gestalt || !trait.tags.includes("individual")) &&
			trait.archetypes.includes(held.archetype) &&
			!held.traits.includes(trait.id) &&
			!trait.opposites.some((opposite) => held.traits.includes(opposite)) &&
			!held.traits.some((id) => SPECIES.traitById(id)?.opposites.includes(trait.id)) &&
			SPECIES.placeable({ trait, identity: held }),
	)
}

function available({ state, empire, tags, species }: TraitPickParams): boolean {
	return pool({ state, empire, tags, species, advanced: false }).length > 0
}

function leviathanOpen({ state, empire }: EmpireParams): LeviathanParams[] {
	if (!marks({ state, empire }).includes(STAGE_THREE)) return []
	const flags = FLAGS.of({ state, empire })
	return LEVIATHAN_TRAITS.filter((entry) => (flags[`harvested_${entry.dna}_dna`] ?? 0) > 0 && (flags[`gained_${entry.dna}_trait`] ?? 0) === 0).map((entry) => ({ ...entry, state, empire }))
}

function weightOf({ state, empire, row }: EmpireParams & { row: { id: string; weight: number; dnaBonus: number; dna: string } }): number {
	if (row.id === LEVIATHAN) return leviathanOpen({ state, empire }).length > 0 ? row.dnaBonus : 0
	const tagging = tagOf({ option: row.id })
	if (tagging === undefined || !available({ state, empire, ...tagging })) return 0
	const bonus = row.dna !== "" && FLAGS.value({ state, empire, flag: `consumed_${row.dna}_dna` }) > 0 ? row.dnaBonus : 0
	return row.weight + bonus
}

function offer({ state, empire, taken }: EmpireParams & { taken: string[] }): string | undefined {
	const rows = TABLES.evopred().choices.filter((row) => !UNBUILT_OPTIONS.includes(row.id) && !taken.includes(row.id))
	const weighted = rows.map((row) => ({ v: row.id, w: weightOf({ state, empire, row }) })).filter((entry) => entry.w > 0)
	return weighted.length === 0 ? undefined : STATE.rng({ state }).weightedChoice(weighted)
}

function generate({ state, empire }: EmpireParams): string[] {
	const offers: string[] = []
	for (let pick = 0; pick < C.choiceCount; pick++) {
		const next = offer({ state, empire, taken: offers })
		if (next !== undefined) offers.push(next)
	}
	return offers
}

function resequenced({ state, empire }: EmpireParams): boolean {
	return marks({ state, empire }).includes(RESEQUENCING)
}

function extra({ state, empire }: EmpireParams): string[] {
	const found: string[] = []
	const entry = { state, empire, species: false }
	if (pool({ ...entry, tags: BASE_TAGS, advanced: resequenced({ state, empire }) }).length > 0) found.push(RANDOM)
	if (marks({ state, empire }).includes("mutation-unnatural-selection") && pool({ ...entry, tags: [...BASE_TAGS, "species"], species: true, advanced: resequenced({ state, empire }) }).length > 0) found.push(UNNATURAL)
	return found
}

function leviathan({ state, empire }: EmpireParams): string | undefined {
	const open = leviathanOpen({ state, empire })
	if (open.length === 0) return undefined
	const picked = STATE.rng({ state }).choice(open)
	state.species[empire]!.traits.push(picked.trait)
	FLAGS.raise({ state, empire, flag: `gained_${picked.dna}_trait` })
	return picked.trait
}

function grant({ state, empire, tags, species }: TraitPickParams): string | undefined {
	const candidates = pool({ state, empire, tags, species, advanced: advanced({ state, empire }) })
	if (candidates.length === 0) return undefined
	const picked = STATE.rng({ state }).choice(candidates)
	state.species[empire]!.traits.push(picked.id)
	return picked.id
}

function apply({ state, empire, option }: ApplyParams): string | undefined {
	const gained = option === LEVIATHAN ? leviathan({ state, empire }) : grant({ state, empire, ...pickTags({ option }) })
	MODIFIERS.invalidate()
	return gained
}

function pickTags({ option }: TagOfParams): Tagging {
	if (option === RANDOM) return { tags: BASE_TAGS, species: false }
	if (option === UNNATURAL) return { tags: [...BASE_TAGS, "species"], species: true }
	return tagOf({ option }) ?? { tags: ["none"], species: false }
}

export const EVOPRED_CHOICES = { generate, apply, extra, available, tagOf, RANDOM, UNNATURAL, LEVIATHAN }
